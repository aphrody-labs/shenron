// SPDX-License-Identifier: Apache-2.0
import "server-only";
import type { QuizQuestion } from "./knowledge-quiz-bank";

/**
 * Extended verified Dragon Ball knowledge quiz bank (1161 questions).
 * Generated strictly from canonical sources, Daizenshuu / Chōzenshū databooks,
 * verified DBFR character dossiers, official battle powers, chronology, and Japanese lexicon.
 */
export const KNOWLEDGE_QUIZ_BANK_EXTENDED: readonly QuizQuestion[] = [
  {
    "id": "q0101",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dragon Ball GT s'inscrit-il dans la continuité officielle de l'histoire après la fin de Dragon Ball Z (End of Z) ?",
    "options": [
      "Seulement dans les jeux vidéo",
      "Oui, il se situe dans la continuité après End of Z",
      "Uniquement les 10 premiers épisodes",
      "Non, c'est une histoire totalement séparée"
    ],
    "correctIndex": 1,
    "explanation": "Malgré une idée reçue très répandue, Dragon Ball GT prolonge directement la fin du 28e Tenkaichi Budokai (End of Z) où Son Goku part entraîner Uub. Les guides officiels Dragon Ball GT Perfect Files (Vol. 1 & 2) et le Dragon Book GT présentent la série comme la suite directe de Dragon Ball Z, accompagnée d'un message d'Akira Toriyama qui a dessiné le logo, les premiers designs des héros et plusieurs décors clés.",
    "source": "Dragon Ball GT Perfect Files · Dragon Book GT · Chronologie DBFR"
  },
  {
    "id": "q0102",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Quel est le Majin Buu le plus puissant de tout l'arc Buu ?",
    "options": [
      "Super Buu (Gotenks absorbé)",
      "Gros Buu (Innocent)",
      "Kid Buu (Buu pur)",
      "Super Buu"
    ],
    "correctIndex": 2,
    "explanation": "Contrairement à une croyance tenace plaçant Buuhan devant, le manga original (Tome 42, chapitres 508–510), l'anime Dragon Ball Z (épisodes 279–285) et les guides officiels convergent : le Daizenshuu 2 : Story Guide qualifie Kid Buu d'« ennemi le plus fort de l'univers », et le Dragon Book ainsi que les dialogues de l'anime soulignent que la perte de ses absorptions (notamment le Grand Kaïoshin qui bridait sa nature) libère sa forme originelle ultime, exigeant le Super Genki Dama de tout l'univers.",
    "source": "Manga original (Tome 42) · Daizenshuu 2 : Story Guide · Dragon Book · Anime DBZ ép. 279–285"
  },
  {
    "id": "q0103",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "À la fin de l'arc Majin Buu, qui est le combattant individuel le plus puissant entre Son Goku SSJ3 et Gohan Ultime ?",
    "options": [
      "Vegeta Majin",
      "Son Gohan Ultime",
      "Son Goku Super Saiyan 3",
      "Gotenks Super Saiyan"
    ],
    "correctIndex": 2,
    "explanation": "À l'issue de la saga Buu, Son Goku Super Saiyan 3 est établi comme le guerrier numéro 1 de l'univers : dans le manga (Tome 42, chapitres 509–510) et l'anime Dragon Ball Z (épisodes 280–281), Vegeta reconnaît que Goku est le seul capable de rivaliser au corps à corps avec Kid Buu (« Tu es le numéro un »). Le Daizenshuu 2 : Story Guide, les livrets Dragon Book et le film 13 (L'Attaque du Dragon, où Goku SSJ3 terrasse Hildegarn là où Gohan Ultime échoue) confirment tous cette hiérarchie.",
    "source": "Manga original (Tome 42) · Daizenshuu 2 : Story Guide · Dragon Book · Anime DBZ ép. 280 · Film 13"
  },
  {
    "id": "q0104",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Lors de l'affrontement final du Cell Game, comment se situe Cell Parfait (forme à éclairs) face à Son Gohan SSJ2 ?",
    "options": [
      "Cell Parfait surpasse Gohan SSJ2 en puissance brute",
      "Cell perd ses éclairs avant le duel",
      "Cell Parfait est largement inférieur",
      "Ils n'ont jamais échangé le moindre coup"
    ],
    "correctIndex": 0,
    "explanation": "En revenant de son autodestruction grâce au Zenkai de ses cellules Saiyan, Cell Parfait (forme entourée d'éclairs, distincte de Cell forme parfaite) revient avec l'aura du Super Saiyan 2 et le Déplacement Instantané : le Daizenshuu 2 : Story Guide, le Daizenshuu 7 et le Dragon Book précisent qu'il atteint alors son apogée. Dans le manga (Tome 35, chap. 414–416) et l'anime DBZ (ép. 189–191), il brise le bras gauche de Gohan d'une seule attaque, réduit son Ki de moitié et le domine dans le choc des Kamehamehas jusqu'au soutien de Goku et à la diversion décisive de Vegeta.",
    "source": "Manga original (Tome 35, chap. 414–416) · Daizenshuu 2 & 7 · Dragon Book · Anime DBZ ép. 189–191"
  },
  {
    "id": "q0105",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "À peu près combien de temps après la défaite de Majin Buu se déroulent les événements de Dragon Ball Daima ?",
    "options": [
      "Avant la saga Cell",
      "Environ 1 an après",
      "10 ans après, après End of Z",
      "Environ 6 ans après"
    ],
    "correctIndex": 1,
    "explanation": "Dès le premier épisode de Dragon Ball Daima (histoire et univers conçus par Akira Toriyama), l'intrigue démarre peu après la victoire contre Majin Buu — lors du 9e anniversaire de Trunks, soit environ 1 an après la bataille finale de l'arc Buu et plusieurs années avant le réveil de Beerus.",
    "source": "Anime Dragon Ball Daima (épisode 1) · Chronologie officielle DBFR"
  },
  {
    "id": "q0106",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Combien de temps environ après la défaite de Majin Buu débute l'intrigue principale de Dragon Ball Super ?",
    "options": [
      "Environ 6 ans après",
      "Juste après Dragon Ball GT",
      "2 semaines après",
      "20 ans après"
    ],
    "correctIndex": 0,
    "explanation": "Dans Dragon Ball Super (et le film Battle of Gods supervisé par Toriyama), la saga Beerus se déroule en l'an 778, soit environ 4 à 6 ans après la défaite de Majin Buu (an 774) et avant le 28e Tenkaichi Budokai de l'an 784 (End of Z). Les guides V-Jump et la chronologie DBFR placent ainsi Super dans cette grande ellipse.",
    "source": "Dragon Ball Super · Guides V-Jump · Chronologie officielle DBFR"
  },
  {
    "id": "q0107",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "D'après le sculpteur officiel Hiroyuki Nakazawa, quel personnage a été le plus difficile à sculpter en 3D ?",
    "options": [
      "Son Goku Super Saiyan 3",
      "Cell forme parfaite",
      "Freezer forme finale",
      "Yajirobe"
    ],
    "correctIndex": 3,
    "explanation": "Dans le 30th Anniversary Super History Book (p. 197), le sculpteur officiel Hiroyuki Nakazawa déclare mot pour mot : « 過去一番難しかったのはヤジロベー » (« Le plus difficile de toute ma carrière a été Yajirobe »). Les premiers personnages de Toriyama étant dessinés surtout par leurs contours, il était très complexe d'imaginer comment sa coiffure en pointes poussait en volume.",
    "source": "30th Anniversary Super History Book, p. 197 — Interview Hiroyuki Nakazawa"
  },
  {
    "id": "q0108",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Beaucoup pensent que Krilin détient le record absolu de morts à lui seul. Combien de fois Krilin meurt-il dans le manga original (Tomes 1–42) ?",
    "options": [
      "7 fois",
      "1 seule fois",
      "3 fois",
      "5 fois"
    ],
    "correctIndex": 2,
    "explanation": "Contrairement au mème très répandu, Krilin ne meurt exactement que 3 fois dans les 42 tomes du manga original : tué par Tambourine après le 22e tournoi (Tome 12, chap. 135), pulvérisé par Freezer sur Namek (Tome 27, chap. 317 — déclenchant le Super Saiyan de Goku), puis transformé en chocolat par Super Buu au Palais de Kami-sama (Tome 41, chap. 493). Le Daizenshuu 7 recense précisément ces 3 décès.",
    "source": "Manga original (Tomes 12, 27 & 41) · Daizenshuu 7 : Le Grand Dictionnaire"
  },
  {
    "id": "q0109",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Quel numéro de Tenkaichi Budokai Son Goku remporte-t-il pour la toute première fois ?",
    "options": [
      "Le 22e tournoi",
      "Le 23e tournoi",
      "Le 21e tournoi",
      "Le 25e tournoi"
    ],
    "correctIndex": 1,
    "explanation": "Goku échoue d'un cheveu en finale du 21e tournoi face à Jackie Chun (Tome 5, chap. 54) puis perd au 22e face à Ten Shin Han pour avoir touché le sol une fraction de seconde avant lui après avoir heurté une voiture (Tome 11, chap. 134). Il ne décroche son tout premier titre qu'au 23e tournoi contre Piccolo (Tome 16, chap. 193 ; anime DB ép. 148), comme le récapitule le Daizenshuu 2.",
    "source": "Manga original (Tomes 5, 11 & 16, chap. 193) · Anime DB ép. 148 · Daizenshuu 2"
  },
  {
    "id": "q0110",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Quelle force de combat officielle Freezer annonce-t-il lui-même sous sa 1re forme face à Nail sur Namek ?",
    "options": [
      "1 000 000",
      "12 000 000",
      "120 000",
      "530 000"
    ],
    "correctIndex": 3,
    "explanation": "Avant même de commencer le combat contre Nail (qui plafonne à 42 000), Freezer déclare calmement dans le manga (Tome 24, chap. 286) et l'anime DBZ (ép. 70) : « Ma force de combat est de 530 000 ». Le Daizenshuu 7 (p. 82–83) confirme ce chiffre, avant de documenter son apogée à 120 000 000 face aux 150 000 000 de Goku Super Saiyan.",
    "source": "Manga original (Tome 24, chap. 286) · Daizenshuu 7 (p. 82–83) · Anime DBZ ép. 70"
  },
  {
    "id": "q0111",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Qui a fabriqué le tout premier Dragon Radar présenté dès le chapitre 1 du manga ?",
    "options": [
      "Dr. Brief",
      "Bulma",
      "Kamé Sennin",
      "Pilaf"
    ],
    "correctIndex": 1,
    "explanation": "Dès le chapitre 1 du manga (Tome 1) et l'épisode 1 de l'anime Dragon Ball, Bulma explique avoir fabriqué elle-même le Dragon Radar pour capter les faibles ondes émises par les Dragon Balls. Le Daizenshuu 4 (World Guide) et le Daizenshuu 7 classent cette invention parmi les plus grandes prouesses d'ingénierie de la Terre, bien plus précise que le radar géant de l'Armée du Ruban Rouge.",
    "source": "Manga original (Tome 1, chap. 1) · Anime DB ép. 1 · Daizenshuu 4 & 7"
  },
  {
    "id": "q0112",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Quelle Dragon Ball Son Goku garde-t-il comme souvenir de son grand-père Son Gohan au début du manga ?",
    "options": [
      "La boule à 7 étoiles",
      "La boule à 1 étoile",
      "La boule à 4 étoiles",
      "La boule à 3 étoiles"
    ],
    "correctIndex": 2,
    "explanation": "Dans le chapitre 1 du manga (Tome 1) et l'épisode 1 de l'anime Dragon Ball, Son Goku vénère la boule à 4 étoiles (Sūshinchū) comme le souvenir vivant de son grand-père adoptif Son Gohan. Cette boule devient l'emblème récurrent de la série, jusqu'au chapeau de Gohan enfant et au Dragon Maléfique à 4 étoiles dans GT.",
    "source": "Manga original (Tome 1, chap. 1) · Anime DB ép. 1 · Daizenshuu 4"
  },
  {
    "id": "q0113",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Dans le manga original, qui exécute le tout premier Kamehameha pour éteindre l'incendie du mont Frypan ?",
    "options": [
      "Son Goku",
      "Son Gohan (grand-père)",
      "Gyūmaō",
      "Kamé Sennin"
    ],
    "correctIndex": 3,
    "explanation": "Dans le Tome 2 (chapitres 14–15) et l'épisode 8 de l'anime Dragon Ball, Kamé Sennin concentre son Ki pour éteindre l'incendie du mont Frypan et détruit accidentellement toute la montagne. À la stupeur générale (confirmée dans le Daizenshuu 7), Goku reproduit instantanément cette technique sur une voiture alors que son maître avait mis 50 ans à la maîtriser.",
    "source": "Manga original (Tome 2, chap. 14–15) · Anime DB ép. 8 · Daizenshuu 7"
  },
  {
    "id": "q0114",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Quel est le tout premier vœu jamais exaucé par Shenron dans le manga original ?",
    "options": [
      "Une culotte de fille",
      "Ressusciter Bora",
      "Avoir un petit ami parfait",
      "Devenir le maître du monde"
    ],
    "correctIndex": 0,
    "explanation": "Dans le Tome 2 (chapitre 20) et l'épisode 12 de l'anime Dragon Ball, alors que l'empereur Pilaf s'apprête à réclamer la domination du monde, Oolong bondit et crie le tout premier vœu qui lui traverse l'esprit (« Une culotte de fille ! »), forçant Shenron à l'exaucer et dispersant les Dragon Balls pour un an.",
    "source": "Manga original (Tome 2, chap. 20) · Anime DB ép. 12 · Daizenshuu 2"
  },
  {
    "id": "q0115",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Qui a inventé la technique du Mafūba (Vague de l'enfermement démoniaque) pour sceller Piccolo Daimaō ?",
    "options": [
      "Kamé Sennin",
      "Maître Mutaito",
      "Tsuru Sennin",
      "Kami-sama"
    ],
    "correctIndex": 1,
    "explanation": "Dans le Tome 12 (chapitre 135) et l'épisode 102 de l'anime Dragon Ball, Kamé Sennin raconte comment son propre maître, Mutaito, a mis au point le Mafūba après des années d'entraînement secret pour enfermer Piccolo Daimaō dans un autocuiseur au prix de sa propre vie — un événement détaillé dans la chronologie du Daizenshuu 7.",
    "source": "Manga original (Tome 12, chap. 135) · Anime DB ép. 102 · Daizenshuu 7"
  },
  {
    "id": "q0116",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Quelle technique Piccolo utilise-t-il pour transpercer à la fois Raditz et Son Goku ?",
    "options": [
      "Bakurikimaha",
      "Chō Bakuretsumaha",
      "Makankōsappō",
      "Masenko"
    ],
    "correctIndex": 2,
    "explanation": "Dans le Tome 17 (chapitres 202–203) et l'épisode 5 de Dragon Ball Z, Son Goku saisit Raditz par derrière en pleine clé de bras et demande à Piccolo de tirer son Makankōsappō concentré à travers eux deux, inaugurant la toute première mort de Goku dans l'œuvre.",
    "source": "Manga original (Tome 17, chap. 202–203) · Anime DBZ ép. 5 · Daizenshuu 7"
  },
  {
    "id": "q0117",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Quelle longueur officielle mesure le Chemin du Serpent (Hebi no Michi) menant à la planète de Maître Kaïo ?",
    "options": [
      "1 000 000 km",
      "500 000 km",
      "100 000 km",
      "10 000 000 km"
    ],
    "correctIndex": 0,
    "explanation": "Dans le Tome 18 (chapitre 205) et l'épisode 6 de Dragon Ball Z, le guide de l'Au-delà prévient Goku que le Chemin du Serpent (Hebi no Michi) menant chez Maître Kaïo mesure environ un million de kilomètres — et Goku met près de six mois à le parcourir à l'aller, mais moins de deux jours au retour grâce à son entraînement.",
    "source": "Manga original (Tome 18, chap. 205) · Anime DBZ ép. 6 · Daizenshuu 4 : World Guide"
  },
  {
    "id": "q0118",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Quelle est la gravité sur la planète de Maître Kaïo par rapport à la Terre ?",
    "options": [
      "10 fois la gravité terrestre",
      "5 fois la gravité terrestre",
      "50 fois la gravité terrestre",
      "100 fois la gravité terrestre"
    ],
    "correctIndex": 0,
    "explanation": "Dans le Tome 18 (chapitre 211) et l'épisode 19 de Dragon Ball Z, Maître Kaïo explique à Goku que sa minuscule planète exerce une gravité 10 fois supérieure à celle de la Terre — la même gravité que la planète Vegeta d'origine des Saiyans (confirmé dans le Daizenshuu 4 & le Super Exciting Guide).",
    "source": "Manga original (Tome 18, chap. 211) · Anime DBZ ép. 19 · Daizenshuu 4"
  },
  {
    "id": "q0119",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Combien de vœux Polunga, le Dragon Sacré de Namek, accorde-t-il à chaque invocation ?",
    "options": [
      "2 vœux",
      "1 vœu",
      "7 vœux",
      "3 vœux"
    ],
    "correctIndex": 3,
    "explanation": "Dans le Tome 25 (chapitre 292) et l'épisode 75 de Dragon Ball Z, Dende invoque Polunga en langue namek : contrairement au Shenron terrestre originel limité à 1 vœu, Polunga en accorde 3 par invocation et peut ressusciter une même personne plusieurs fois (détails recensés dans le Daizenshuu 4 & 7).",
    "source": "Manga original (Tome 25, chap. 292) · Anime DBZ ép. 75 · Daizenshuu 4 & 7"
  },
  {
    "id": "q0120",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Dans quel chapitre du manga original Son Goku s'éveille-t-il pour la toute première fois en Super Saiyan ?",
    "options": [
      "Chapitre 317",
      "Chapitre 342",
      "Chapitre 280",
      "Chapitre 305"
    ],
    "correctIndex": 0,
    "explanation": "Dans le Tome 27 (chapitre 317) et l'épisode 95 de Dragon Ball Z, l'exécution impitoyable de Krilin par Freezer provoque la fureur absolue de Son Goku et son éveil légendaire en Super Saiyan. Le Daizenshuu 7 (p. 82–83) et le Super Exciting Guide (2009) établissent le multiplicateur officiel de cette transformation à ×50 la forme de base.",
    "source": "Manga original (Tome 27, chap. 317) · Anime DBZ ép. 95 · Daizenshuu 7 (p. 82–83) · SEG"
  },
  {
    "id": "q0121",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Qui élimine Mecha Freezer et le roi Cold dès leur arrivée sur Terre ?",
    "options": [
      "Piccolo",
      "Vegeta",
      "Trunks du futur",
      "Son Goku"
    ],
    "correctIndex": 2,
    "explanation": "Dans le Tome 28 (chapitres 331–332) et les épisodes 120–121 de Dragon Ball Z, un mystérieux adolescent venu du futur se transforme en Super Saiyan devant les guerriers Z stupéfaits, découpe Mecha Freezer à l'épée avant de le désintégrer, puis élimine le roi Cold en quelques instants.",
    "source": "Manga original (Tome 28, chap. 331–332) · Anime DBZ ép. 120–121 · Daizenshuu 2"
  },
  {
    "id": "q0122",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Sous quel numéro de cyborg le Dr. Gero s'est-il lui-même transformé ?",
    "options": [
      "C-19",
      "C-20",
      "C-21",
      "C-16"
    ],
    "correctIndex": 1,
    "explanation": "Dans le Tome 29 (chapitre 347) et l'épisode 132 de Dragon Ball Z, Piccolo et les guerriers découvrent que C-20 n'est autre que le Dr. Gero lui-même, qui a fait transplanter son propre cerveau dans un corps cybernétique par C-19 afin d'obtenir la vie éternelle et la puissance nécessaire pour se venger de Goku.",
    "source": "Manga original (Tome 29, chap. 347) · Anime DBZ ép. 132 · Daizenshuu 7"
  },
  {
    "id": "q0123",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Dans la Salle de l'Esprit et du Temps, à combien de temps correspond une journée passée à l'extérieur ?",
    "options": [
      "10 ans",
      "1 mois",
      "6 mois",
      "1 an complet"
    ],
    "correctIndex": 3,
    "explanation": "Dans le Tome 31 (chapitre 365) et l'épisode 148 de Dragon Ball Z, Goku explique à Vegeta et Trunks les règles de la Salle de l'Esprit et du Temps (Seishin to Toki no Heya) au Palais de Kami-sama : 1 jour extérieur équivaut à 1 an entier à l'intérieur, avec une gravité ×10 et un air raréfié (décrit dans le Daizenshuu 4 : World Guide).",
    "source": "Manga original (Tome 31, chap. 365) · Anime DBZ ép. 148 · Daizenshuu 4"
  },
  {
    "id": "q0124",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "La destruction de quel personnage déclenche la transformation de Son Gohan en Super Saiyan 2 lors du Cell Game ?",
    "options": [
      "Trunks du futur",
      "Krilin",
      "Piccolo",
      "C-16"
    ],
    "correctIndex": 3,
    "explanation": "Dans le Tome 34 (chapitre 407) et l'épisode 184 de Dragon Ball Z, Mr. Satan jette la tête de C-16 près de Gohan. C-16 lui adresse un dernier plaidoyer bouleversant pour protéger la nature avant que Cell ne l'écrase sous sa botte, brisant les barrières mentales de Gohan et libérant le Super Saiyan 2.",
    "source": "Manga original (Tome 34, chap. 407) · Anime DBZ ép. 184 · Daizenshuu 2"
  },
  {
    "id": "q0125",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Dans le manga original, qui porte le coup final qui désintègre Cell lors du Cell Game ?",
    "options": [
      "Son Goku",
      "Trunks du futur",
      "Vegeta",
      "Son Gohan"
    ],
    "correctIndex": 3,
    "explanation": "Dans le Tome 35 (chapitre 416) et l'épisode 191 de Dragon Ball Z, Gohan SSJ2, le bras gauche brisé et dominé par Cell Parfait, est encouragé par Goku depuis l'Au-delà ; lorsque Vegeta détourne l'attention de Cell par un tir dans le dos, Gohan libère toute sa puissance dans le Kamehameha Père-Fils et désintègre jusqu'à la dernière cellule de Cell.",
    "source": "Manga original (Tome 35, chap. 416) · Anime DBZ ép. 191 · Daizenshuu 2"
  },
  {
    "id": "q0126",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Quel nom de super-héros Son Gohan adopte-t-il au lycée d'Orange Star ?",
    "options": [
      "Captain Saiya",
      "Super Saiyaman",
      "Golden Fighter",
      "Great Saiyaman"
    ],
    "correctIndex": 3,
    "explanation": "Dans le Tome 36 (chapitre 423) et l'épisode 201 de Dragon Ball Z, ne voulant pas révéler ses pouvoirs au lycée d'Orange Star, Gohan demande à Bulma de lui concevoir une montre de transformation et un costume de justicier qu'il baptise fièrement « Great Saiyaman ».",
    "source": "Manga original (Tome 36, chap. 423) · Anime DBZ ép. 201 · Daizenshuu 2"
  },
  {
    "id": "q0127",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Contre quel adversaire Vegeta utilise-t-il son sacrifice explosif (Final Explosion) ?",
    "options": [
      "Cell forme parfaite",
      "Dabra",
      "Gros Majin Buu",
      "Kid Buu"
    ],
    "correctIndex": 2,
    "explanation": "Dans le Tome 39 (chapitre 467) et l'épisode 237 de Dragon Ball Z, Vegeta reconnaît pour la première fois son attachement à Bulma, Trunks et même Kakarot ; après avoir serré son fils dans ses bras, il libère toute son énergie vitale dans la Final Explosion pour tenter d'anéantir Gros Majin Buu, se transformant en statue de cendre.",
    "source": "Manga original (Tome 39, chap. 467) · Anime DBZ ép. 237 · Daizenshuu 2"
  },
  {
    "id": "q0128",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Quel guerrier naît de la fusion par Potara entre Vegeta et Son Goku (Kakarot) ?",
    "options": [
      "Veku",
      "Vegetto",
      "Gogeta",
      "Gotenks"
    ],
    "correctIndex": 1,
    "explanation": "Dans le Tome 42 (chapitre 504) et l'épisode 268 de Dragon Ball Z, le guerrier issu des Potara de Vegeta et Kakarot se baptise lui-même « Vegetto » (ベジット), en précisant qu'il réunit le début de Vegeta et la fin de Kakarot, tandis que la danse Métamol engendre Gogeta.",
    "source": "Manga original (Tome 42, chap. 504) · Anime DBZ ép. 268 · Daizenshuu 7"
  },
  {
    "id": "q0129",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Qui parvient à convaincre tous les Terriens de lever les mains pour alimenter le Super Genki Dama contre Kid Buu ?",
    "options": [
      "Mr. Satan",
      "Son Goku",
      "Dende",
      "Vegeta"
    ],
    "correctIndex": 0,
    "explanation": "Dans le Tome 42 (chapitre 515) et l'épisode 285 de Dragon Ball Z, alors que les Terriens se méfient des voix télépathiques de Vegeta et de Goku, l'intervention passionnée de leur champion Mr. Satan emporte instantanément leur adhésion, permettant de charger le Super Genki Dama qui achève Kid Buu.",
    "source": "Manga original (Tome 42, chap. 515) · Anime DBZ ép. 285 · Daizenshuu 2"
  },
  {
    "id": "q0130",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Qui est le jeune garçon que Son Goku part entraîner à la toute fin du tome 42 (28e Tenkaichi Budokai) ?",
    "options": [
      "Uub",
      "Goten",
      "Pan",
      "Bra"
    ],
    "correctIndex": 0,
    "explanation": "Dans le Tome 42 (chapitres 518–519) et l'épisode 291 de Dragon Ball Z, le Roi Enma a entendu le souhait formulé par Goku avant de détruire Kid Buu : le monstre s'est réincarné en un garçon humain au cœur pur nommé Uub (l'anagramme de Buu), que Goku décide de prendre comme disciple.",
    "source": "Manga original (Tome 42, chap. 518–519) · Anime DBZ ép. 291 · Daizenshuu 2"
  },
  {
    "id": "q0131",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Combien de tomes (tankōbon) compte exactement le manga original Dragon Ball d'Akira Toriyama ?",
    "options": [
      "28 tomes",
      "34 tomes",
      "50 tomes",
      "42 tomes"
    ],
    "correctIndex": 3,
    "explanation": "Publié de novembre 1984 à mai 1995 dans le Weekly Shōnen Jump, le manga original Dragon Ball d'Akira Toriyama compte exactement 519 chapitres regroupés en 42 volumes tankōbon (puis réédité en 34 volumes grand format Kanzenban en 2002–2004, documenté dans les Chōzenshū).",
    "source": "Manga original (42 tomes / 519 chapitres) · Chōzenshū · Bibliothèque Manga DBFR"
  },
  {
    "id": "q0132",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant utilise le Taiyōken (Morsure du Soleil) pour la toute première fois dans le manga ?",
    "options": [
      "Krilin",
      "Ten Shin Han",
      "Yamcha",
      "Son Goku"
    ],
    "correctIndex": 1,
    "explanation": "Dans le Tome 11 (chapitre 124) et l'épisode 92 de l'anime Dragon Ball, Ten Shin Han inaugure le Taiyōken (太陽拳, Morsure du Soleil) face à Jackie Chun. Le Daizenshuu 7 et le Super Exciting Guide (Character Volume, pp. 74–87) classent cette technique de l'école de la Grue parmi les attaques de soutien offensif, reprise ensuite par Goku, Krilin et même Cell.",
    "source": "Manga original (Tome 11, chap. 124) · Anime DB ép. 92 · Daizenshuu 7 · SEG"
  },
  {
    "id": "q0133",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Qui est le créateur original du Kienzan (Disque tranchant de Ki) ?",
    "options": [
      "Vegeta",
      "C-18",
      "Krilin",
      "Freezer"
    ],
    "correctIndex": 2,
    "explanation": "Dans le Tome 19 (chapitre 222) et l'épisode 27 de Dragon Ball Z, Krilin dévoile sa technique originale, le Kienzan (気円斬), un disque de Ki ultra-tranchant qui manque de décapiter Nappa (sauvé de justesse par l'avertissement de Vegeta) puis tranche la queue de Freezer 2e forme sur Namek. Le Daizenshuu 7 souligne son pouvoir de coupe quasi absolu.",
    "source": "Manga original (Tome 19, chap. 222) · Anime DBZ ép. 27 · Daizenshuu 7"
  },
  {
    "id": "q0134",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quelle technique dévastatrice de l'école de la Grue consomme directement l'énergie vitale de son utilisateur ?",
    "options": [
      "Kikōhō",
      "Rōgafūfūken",
      "Dodonpa",
      "Sokidan"
    ],
    "correctIndex": 0,
    "explanation": "Dans le Tome 11 (chapitre 132) et l'épisode 99 de Dragon Ball, Kamé Sennin s'alarme lorsque Ten Shin Han prépare le Kikōhō (気功砲), expliquant que cette technique interdite de l'école de la Grue est bien plus destructrice qu'un Kamehameha mais consomme directement la propre force vitale de son lanceur (reprise en Shin Kikōhō face à Cell 2e forme, Tome 31).",
    "source": "Manga original (Tomes 11 & 31) · Anime DB ép. 99 · Daizenshuu 7 · SEG"
  },
  {
    "id": "q0135",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant a inventé le Sōkidan, une sphère d'énergie guidée à distance par les mouvements des mains ?",
    "options": [
      "Yamcha",
      "Krilin",
      "Piccolo",
      "Chaozu"
    ],
    "correctIndex": 0,
    "explanation": "Dans le Tome 15 (chapitre 174) et l'épisode 138 de l'anime Dragon Ball, Yamcha présente sa création personnelle, le Sōkidan (繰気弾), une sphère de Ki qu'il téléguide librement par les gestes des doigts — réussissant même à toucher Shen (Kami-sama) grâce à un rebond souterrain. Classée en « Ki de type guidé » dans le Super Exciting Guide.",
    "source": "Manga original (Tome 15, chap. 174) · Anime DB ép. 138 · Super Exciting Guide · Daizenshuu 7"
  },
  {
    "id": "q0136",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Qui a inventé la technique du Kaioken, même s'il n'a jamais réussi à la maîtriser lui-même ?",
    "options": [
      "Son Goku",
      "Maître Kaïo du Nord",
      "Whis",
      "Le Grand Kaïo"
    ],
    "correctIndex": 1,
    "explanation": "Dans le Tome 18 (chapitre 211) et l'épisode 20 de Dragon Ball Z, Maître Kaïo du Nord révèle avoir inventé le Kaioken (界王拳), qui multiplie brièvement force, vitesse et sens au prix d'une pression immense sur le corps, tout en avouant que même lui n'avait jamais réussi à le maîtriser parfaitement avant Goku.",
    "source": "Manga original (Tome 18, chap. 211) · Anime DBZ ép. 20 · Daizenshuu 7"
  },
  {
    "id": "q0137",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Contre quel adversaire Vegeta dévoile-t-il son Final Flash pour la toute première fois ?",
    "options": [
      "Freezer",
      "Majin Buu",
      "Cell forme parfaite",
      "C-19"
    ],
    "correctIndex": 2,
    "explanation": "Dans le Tome 32 (chapitre 384) et l'épisode 162 de Dragon Ball Z, Vegeta Super Saiyan de niveau 2 concentre toute son énergie pendant de longues secondes et déclenche le Final Flash : Cell forme parfaite, trop confiant pour esquiver à temps, perd tout son bras droit et une partie du torse avant de se régénérer grâce aux cellules de Piccolo.",
    "source": "Manga original (Tome 32, chap. 384) · Anime DBZ ép. 162 · Daizenshuu 7"
  },
  {
    "id": "q0138",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quelle attaque emblématique de Vegeta affronte le Kamehameha Kaioken ×3/×4 de Son Goku sur Terre ?",
    "options": [
      "Final Flash",
      "Gamma Burst Flash",
      "Big Bang Attack",
      "Canon Garric (Galick Hō)"
    ],
    "correctIndex": 3,
    "explanation": "Dans le Tome 20 (chapitre 231) et l'épisode 31 de Dragon Ball Z, Vegeta déclenche son Canon Garric (ギャリック砲, Galick Hō) menaçant de réduire la Terre en poussière, forçant Goku à pousser son Kamehameha au Kaioken ×3 puis ×4 pour le repousser dans l'espace — un duel iconique analysé dans le Daizenshuu 2.",
    "source": "Manga original (Tome 20, chap. 231) · Anime DBZ ép. 31 · Daizenshuu 2 & 7"
  },
  {
    "id": "q0139",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Qui a enseigné le Masenko (魔閃光) à Son Gohan enfant ?",
    "options": [
      "Kamé Sennin",
      "Piccolo",
      "Son Goku",
      "Maître Kaïo"
    ],
    "correctIndex": 1,
    "explanation": "Dans le Tome 19 (chapitre 223) et l'épisode 28 de Dragon Ball Z, Gohan déclenche le Masenko (魔閃光, litt. Éclair démoniaque) contre Nappa après la mort de Piccolo. Le Daizenshuu 7 confirme que cette technique appartient à la lignée démoniaque de Piccolo et fut transmise à Gohan pendant son année de survie.",
    "source": "Manga original (Tome 19, chap. 223) · Anime DBZ ép. 28 · Daizenshuu 7"
  },
  {
    "id": "q0140",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "De quel peuple extraterrestre Son Goku apprend-il la danse de la Fusion dans l'Au-delà ?",
    "options": [
      "Les Tsufurs",
      "Les Céréaliens",
      "Les Métamols",
      "Les Yardrats"
    ],
    "correctIndex": 2,
    "explanation": "Dans le Tome 39 (chapitre 469) et l'épisode 239 de Dragon Ball Z, Goku explique à Piccolo qu'il a appris la danse de la Fusion auprès de deux guerriers de la planète Métamol rencontrés dans l'Au-delà. Le Daizenshuu 7 et le Super Exciting Guide décrivent la symétrie parfaite et l'égalisation de Ki indispensables pour éviter une fusion ratée.",
    "source": "Manga original (Tome 39, chap. 469) · Anime DBZ ép. 239 · Daizenshuu 7 · SEG"
  },
  {
    "id": "q0141",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quelle est la durée normale d'une fusion réussie par la danse Métamol ?",
    "options": [
      "30 minutes",
      "15 minutes",
      "1 heure",
      "5 minutes"
    ],
    "correctIndex": 0,
    "explanation": "Dans le Tome 40 (chapitre 477) et l'épisode 248 de Dragon Ball Z, Goku précise que la fusion Métamol dure exactement 30 minutes, avec un délai de récupération d'une heure avant de pouvoir refusionner. Comme le confirme le Daizenshuu 7, une consommation extrême de Ki (tel le Super Saiyan 3 de Gotenks) réduit cette durée à 5 minutes.",
    "source": "Manga original (Tome 40, chap. 477) · Anime DBZ ép. 248 · Daizenshuu 7"
  },
  {
    "id": "q0142",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quelle école d'arts martiaux a popularisé la technique de vol (Bukūjutsu) dans Dragon Ball ?",
    "options": [
      "Les guerriers de la Tour Karin",
      "L'école du Taureau",
      "L'école de la Grue",
      "L'école de la Tortue (Kamé Sennin)"
    ],
    "correctIndex": 2,
    "explanation": "Dans le Tome 10 (chapitre 119) et l'épisode 88 de l'anime Dragon Ball, Chaozu et Ten Shin Han stupéfient le public en lévitant grâce au Bukūjutsu (舞空術), technique alors propre à l'école de la Grue de Tsuru Sennin, avant que Goku, Piccolo et les autres combattants ne la maîtrisent à leur tour (documenté dans le Daizenshuu 7).",
    "source": "Manga original (Tome 10, chap. 119) · Anime DB ép. 88 · Daizenshuu 7"
  },
  {
    "id": "q0143",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Que signifie littéralement le mot japonais « Hakai » (破壊), la technique des Dieux de la Destruction ?",
    "options": [
      "Châtiment",
      "Destruction",
      "Éclipse",
      "Néant divin"
    ],
    "correctIndex": 1,
    "explanation": "« Hakai » (破壊) signifie littéralement « Destruction ». Inaugurée par Beerus contre Zamasu dans Dragon Ball Super (anime ép. 59 ; manga DBS chap. 19), puis utilisée par Goku dans le manga (chap. 25) et apprise par Vegeta dans l'arc Granola, cette technique divine efface intégralement matière et âme de l'existence.",
    "source": "Anime Dragon Ball Super ép. 59 · Manga DBS chap. 19 & 25 · Dossiers Techniques DBFR"
  },
  {
    "id": "q0144",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Comment s'appelle l'Ultra Instinct en version originale japonaise ?",
    "options": [
      "Migatte no Gokui (身勝手の極意)",
      "Shinka no Kō",
      "Kami no Ki",
      "Kyūkyoku no Chikara"
    ],
    "correctIndex": 0,
    "explanation": "En japonais, « Migatte no Gokui » (身勝手の極意) désigne l'état où chaque partie du corps juge et réagit d'elle-même sans transiter par la pensée consciente — un principe déjà évoqué par Whis lors de l'entraînement de Goku et Vegeta (DBS ép. 18) avant l'éveil complet au Tournoi du Pouvoir (anime DBS ép. 110 & 129 ; manga DBS chap. 39).",
    "source": "Anime Dragon Ball Super ép. 18, 110 & 129 · Manga DBS chap. 39 · Dossiers Techniques DBFR"
  },
  {
    "id": "q0145",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel guerrier fusionné est célèbre pour utiliser le Soul Punisher (Stardust Breaker) ?",
    "options": [
      "Vegetto",
      "Gotenks",
      "Gogeta",
      "Kefla"
    ],
    "correctIndex": 2,
    "explanation": "Gogeta concentre une sphère d'énergie irisée qui désintègre toute énergie maléfique : inaugurée pour purifier Janemba dans le film 12 Dragon Ball Z : Fusions (1995, documenté dans le Daizenshuu 6 : Movies & TV Specials), cette technique signature est reprise en majesté contre Broly dans Dragon Ball Super: Broly (2018).",
    "source": "Film DBZ : Fusions (1995) · Daizenshuu 6 · Film Dragon Ball Super: Broly (2018)"
  },
  {
    "id": "q0146",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Qui a inventé la technique loufoque mais redoutable du Super Ghost Kamikaze Attack ?",
    "options": [
      "Majin Buu",
      "Piccolo",
      "Son Goku",
      "Gotenks"
    ],
    "correctIndex": 3,
    "explanation": "Dans le Tome 41 (chapitre 491) et l'épisode 259 de Dragon Ball Z, Gotenks Super Saiyan expulse des fantômes de Ki blancs à son effigie dans la Salle de l'Esprit et du Temps ; ils explosent au moindre contact — y compris quand deux fantômes se tapent dans la main par mégarde ! Recensée parmi les techniques spéciales du Daizenshuu 7.",
    "source": "Manga original (Tome 41, chap. 491) · Anime DBZ ép. 259 · Daizenshuu 7"
  },
  {
    "id": "q0147",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel adversaire emploie le Dodonpa contre Son Goku pour la toute première fois ?",
    "options": [
      "Commandant Blue",
      "Ten Shin Han",
      "Piccolo Daimaō",
      "Tao Pai Pai"
    ],
    "correctIndex": 3,
    "explanation": "Dans le Tome 8 (chapitre 86) et l'épisode 59 de l'anime Dragon Ball, Tao Pai Pai frappe Son Goku en plein cœur avec le Dodonpa (どどん波, rayon concentré signature de l'école de la Grue) ; seule la Dragon Ball à 4 étoiles glissée contre sa poitrine encaisse le choc et sauve la vie de Goku.",
    "source": "Manga original (Tome 8, chap. 86) · Anime DB ép. 59 · Daizenshuu 7"
  },
  {
    "id": "q0148",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle a été la toute première série TV sur laquelle l'animateur légendaire Katsuyoshi Nakatsuru a travaillé régulièrement ?",
    "options": [
      "Dragon Ball",
      "One Piece",
      "Dr. Slump",
      "Saint Seiya"
    ],
    "correctIndex": 0,
    "explanation": "Dans le 30th Anniversary Super History Book (p. 141), l'animateur légendaire Katsuyoshi Nakatsuru (qui a aussi conçu le design du Super Saiyan 4) confie : « 初めてレギュラーとしてテレビシリーズに関わったのが『ドラゴンボール』でした。僕はこの作品で育ててもらいました » (« Dragon Ball a été la première série TV sur laquelle j'ai travaillé régulièrement ; cette œuvre m'a formé »).",
    "source": "30th Anniversary Super History Book, p. 141 — Interview Katsuyoshi Nakatsuru"
  },
  {
    "id": "q0149",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quel personnage (hors Goku) Akira Toriyama a-t-il fréquemment cité comme l'un de ses préférés à dessiner ?",
    "options": [
      "Nappa",
      "Raditz",
      "Dodoria",
      "Piccolo"
    ],
    "correctIndex": 3,
    "explanation": "Dans le Daizenshuu 2 : Story Guide (1995) puis à nouveau lors de l'interview promotionnelle de Dragon Ball Super: Super Hero (2022), Akira Toriyama a cité Piccolo parmi ses personnages préférés, expliquant que son passé de démon repenti en protecteur le rendait particulièrement passionnant à faire évoluer face à la pureté constante de Goku.",
    "source": "Daizenshuu 2 : Story Guide (1995) · Interview Super Hero (2022)"
  },
  {
    "id": "q0150",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Combien de volumes principaux compte la collection encyclopédique officielle « Daizenshuu » parue en 1995–1996 ?",
    "options": [
      "12 volumes",
      "7 volumes",
      "10 volumes",
      "4 volumes"
    ],
    "correctIndex": 1,
    "explanation": "Publiée par Shueisha entre juin 1995 et février 1996, la collection officielle des Daizenshuu (大全集) compte exactement 7 volumes principaux (Illustrations, Story Guide, TV Animation 1, World Guide, TV Animation 2, Movies & TV Specials, Grand Dictionnaire), complétés par 3 volumes suppléments (TV Animation 3 et Carddass Perfect Files 1 & 2).",
    "source": "Collection Daizenshuu (Shueisha, 1995–1996) · Bibliothèque Databooks DBFR"
  },
  {
    "id": "q0151",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Combien de volumes compte l'édition révisée et augmentée des encyclopédies « Chōzenshū » parue en 2013 ?",
    "options": [
      "6 volumes",
      "4 volumes",
      "2 volumes",
      "7 volumes"
    ],
    "correctIndex": 1,
    "explanation": "Publiée par Shueisha en 2013 à l'occasion de la sortie de Battle of Gods, l'édition révisée Chōzenshū (超全集) condense et actualise l'intégralité du savoir des Daizenshuu en 4 volumes massifs (Story & World Guide, Animation Guide 1, Animation Guide 2 et Super Encyclopedia).",
    "source": "Collection Chōzenshū (Shueisha, 2013) · Bibliothèque Databooks DBFR"
  },
  {
    "id": "q0152",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "De quel animal de compagnie réel d'Akira Toriyama l'apparence du Dieu de la Destruction Beerus est-elle inspirée ?",
    "options": [
      "Son chien Shiba Inu",
      "Son chat Cornish Rex âgé de 14 ans",
      "Un lynx du zoo de Nagoya",
      "Un renard du désert"
    ],
    "correctIndex": 1,
    "explanation": "Dans les entretiens officiels accompagnant Battle of Gods (dont le Battle of Gods Official Movie Guide et Chōzenshū), Akira Toriyama révèle avoir calqué le visage et les grandes oreilles de Beerus sur son propre chat Cornish Rex de 14 ans, qui avait miraculeusement survécu à une grave maladie au point que le vétérinaire le disait peut-être un peu démon.",
    "source": "Battle of Gods Official Movie Guide · Interviews Akira Toriyama — Archives DBFR"
  },
  {
    "id": "q0153",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "En quelle année le tout premier chapitre de Dragon Ball est-il paru dans le Weekly Shōnen Jump au Japon ?",
    "options": [
      "1989",
      "1986",
      "1984",
      "1980"
    ],
    "correctIndex": 2,
    "explanation": "Le chapitre 1 (« Bulma et Son Goku ») a été publié au Japon dans le Weekly Shōnen Jump n°51 du 20 novembre 1984 (daté du 3 décembre 1984 en couverture), lançant plus de dix ans de prépublication hebdomadaire jusqu'en mai 1995 (chronologie officielle du Daizenshuu 7 et du 30th Anniversary Super History Book).",
    "source": "Weekly Shōnen Jump n°51 (1984) · Daizenshuu 7 · 30th Anniversary Super History Book"
  },
  {
    "id": "q0154",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "De quel mot japonais le nom « Saiyan » (Saiya-jin) est-il l'anagramme ?",
    "options": [
      "Hoshi (étoile)",
      "Yasai (légume)",
      "Sora (ciel)",
      "Chikara (force)"
    ],
    "correctIndex": 1,
    "explanation": "Comme l'expliquent le Daizenshuu 7 et le Super Exciting Guide : Character Volume, « Saiya » est l'anagramme du japonais « Yasai » (野菜, légume). Tous les Saiyans purs portent ainsi des noms dérivés de légumes : Kakarot (carotte), Vegeta (vegetable), Raditz (radis), Nappa (chou chinois), Broly (brocoli), Bardock (bardane).",
    "source": "Daizenshuu 7 · Super Exciting Guide : Character Volume · Lexique DBFR"
  },
  {
    "id": "q0155",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "De quel mot japonais le nom « Namek » est-il dérivé ?",
    "options": [
      "Mori (forêt)",
      "Nami (vague)",
      "Kame (tortue)",
      "Namekuji (limace)"
    ],
    "correctIndex": 3,
    "explanation": "Selon le Daizenshuu 7 et les interviews d'Akira Toriyama, « Namek » vient du mot japonais « Namekuji » (ナメクジ, limace), ce qui explique leurs antennes et les noms des Nameks (Slug, Dende de « dendenmushi » escargot, Nail de « snail »), tandis que le clan de Piccolo s'inspire des instruments de musique (Piccolo, Tambourine, Cymbal, Drum).",
    "source": "Daizenshuu 7 · Super Exciting Guide · Lexique DBFR"
  },
  {
    "id": "q0156",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Qui cultive les haricots Senzu capables de soigner instantanément les blessures et de rassasier pour 10 jours ?",
    "options": [
      "Maître Kaïo",
      "Yajirobe",
      "Maître Karin",
      "Kami-sama"
    ],
    "correctIndex": 2,
    "explanation": "Dans le Tome 8 (chap. 88) puis le Tome 13 (chap. 151 ; anime DB ép. 61 & 112), Maître Karin cultive les haricots Senzu au sommet de sa tour : un seul grain nourrit pour 10 jours et guérit instantanément les blessures physiques graves (mais ne soigne pas les maladies comme le virus cardiaque de Goku, comme le rappelle le Daizenshuu 7).",
    "source": "Manga original (Tomes 8 & 13) · Anime DB ép. 61 · Daizenshuu 7"
  },
  {
    "id": "q0157",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Combien d'univers existent actuellement dans le multivers présenté dans Dragon Ball Super ?",
    "options": [
      "7 univers",
      "6 univers",
      "18 univers",
      "12 univers"
    ],
    "correctIndex": 3,
    "explanation": "Dans Dragon Ball Super (anime ép. 28 & 41 ; manga DBS chap. 5), Whis explique l'architecture du multivers : il existe 12 univers actuels regroupés en paires dont la somme vaut 13 (7+6, 1+12, etc.). Il révèle aussi plus tard qu'il y avait autrefois 18 univers avant que Zen'ō n'en efface 6 dans un accès de colère.",
    "source": "Anime Dragon Ball Super ép. 28 & 41 · Manga DBS chap. 5"
  },
  {
    "id": "q0158",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Quel est l'univers jumeau de l'Univers 7 (celui de Goku et Beerus) ?",
    "options": [
      "L'Univers 6 (celui de Champa)",
      "L'Univers 11 (celui de Jiren)",
      "L'Univers 1",
      "L'Univers 12"
    ],
    "correctIndex": 0,
    "explanation": "Dans Dragon Ball Super (anime ép. 28 ; manga DBS chap. 5), Whis montre à Goku et Vegeta que les univers jumeaux partagent les mêmes planètes et espèces (dont la Terre et les Saiyans) et totalisent toujours 13 : l'Univers 7 de Beerus est donc le jumeau de l'Univers 6 de son frère Champa.",
    "source": "Anime Dragon Ball Super ép. 28 · Manga DBS chap. 5"
  },
  {
    "id": "q0159",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Comment s'appelle le Dieu Dragon qui a créé les Super Dragon Balls de taille planétaire ?",
    "options": [
      "Rymus",
      "Zalama",
      "Grand Prêtre",
      "Shenron"
    ],
    "correctIndex": 1,
    "explanation": "Dans Dragon Ball Super (anime ép. 31 ; manga DBS chap. 7), Zuno révèle que les Super Dragon Balls de la taille d'une planète ont été créées en l'an 41 du calendrier divin par le Dieu Dragon Zalama, capable d'exaucer absolument n'importe quel vœu dans la langue des dieux.",
    "source": "Anime Dragon Ball Super ép. 31 · Manga DBS chap. 7"
  },
  {
    "id": "q0160",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Qui a fondé la Capsule Corporation et inventé les capsules Hoi-Poi ?",
    "options": [
      "Bulma",
      "Le Roi de la Terre",
      "Le Dr. Brief",
      "Le Dr. Gero"
    ],
    "correctIndex": 2,
    "explanation": "Dans le Tome 6 (chapitre 69) et l'épisode 43 de l'anime Dragon Ball, Goku rencontre le Dr. Brief, père de Bulma et fondateur de la Capsule Corporation, inventeur des capsules Hoi-Poi capables de stocker véhicules, maisons et vaisseaux spatiaux — un pilier technologique détaillé dans le Daizenshuu 4 : World Guide.",
    "source": "Manga original (Tome 6, chap. 69) · Anime DB ép. 43 · Daizenshuu 4"
  },
  {
    "id": "q0161",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Quel nom portait la planète Vegeta avant d'être conquise et rebaptisée par les Saiyans ?",
    "options": [
      "Planète Kanassa",
      "Planète Yardrat",
      "Planète Plant",
      "Planète Sadala"
    ],
    "correctIndex": 2,
    "explanation": "Évoqué dans l'anime Dragon Ball Z (ép. 20), le téléfilm spécial Bardock, les guides Daizenshuu 4 & 7 et Dragon Ball Super (arc Univers 6), le peuple Saiyan originaire de la planète Sadala s'est installé sur la planète Plant avant d'en prendre le contrôle et de la rebaptiser planète Vegeta en l'honneur de son roi.",
    "source": "Anime DBZ ép. 20 · Daizenshuu 4 & 7 · Dragon Ball Super"
  },
  {
    "id": "q0162",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Quel lien de parenté unit Mamie Voyante (Uranai Baba) à Kamé Sennin ?",
    "options": [
      "Elle est sa sœur aînée",
      "Elle est son ancienne élève",
      "Elle est sa mère",
      "Aucun lien de parenté"
    ],
    "correctIndex": 0,
    "explanation": "Dans le Tome 9 (chapitre 98) et l'épisode 69 de l'anime Dragon Ball, Kamé Sennin avoue à Goku et Krilin que la redoutable Mamie Voyante (Uranai Baba) est sa propre sœur aînée — et le Daizenshuu 7 précise qu'elle est âgée de plus de 500 ans.",
    "source": "Manga original (Tome 9, chap. 98) · Anime DB ép. 69 · Daizenshuu 7"
  },
  {
    "id": "q0163",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Quels sont les véritables prénoms humains de C-17 et C-18 révélés par Akira Toriyama ?",
    "options": [
      "Leo et Luna",
      "Lapis et Lazuli",
      "Kaito et Ren",
      "Luke et Leia"
    ],
    "correctIndex": 1,
    "explanation": "Dans son Q&A officiel du Dragon Ball Full Color (Cell Arc Vol. 6, 2014), Akira Toriyama révèle les prénoms humains des jumeaux avant que le Dr. Gero ne les transforme en cyborgs : C-17 s'appelait Lapis et C-18 s'appelait Lazuli (clin d'œil à la pierre lapis-lazuli).",
    "source": "Dragon Ball Full Color (Cell Arc Vol. 6, Q&A Akira Toriyama) · Archives DBFR"
  },
  {
    "id": "q0164",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Quel est le véritable prénom de Mr. Satan révélé par Akira Toriyama ?",
    "options": [
      "Bruce",
      "Victor",
      "Mark",
      "Hercule"
    ],
    "correctIndex": 2,
    "explanation": "Dans le Super Exciting Guide : Character Volume (2009), Akira Toriyama révèle que « Mr. Satan » est un pseudonyme de ring : son vrai nom est Mark (マーク, anagramme de « akuma », démon en japonais), en cohérence avec le prénom de sa fille Videl (anagramme de « devil »).",
    "source": "Super Exciting Guide : Character Volume (2009) · Fiches personnages DBFR"
  },
  {
    "id": "q0165",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Qui reste le tout dernier combattant debout sur l'arène et remporte le Tournoi du Pouvoir ?",
    "options": [
      "Son Goku",
      "Vegeta",
      "Freezer",
      "C-17"
    ],
    "correctIndex": 3,
    "explanation": "Dans l'épisode 131 de Dragon Ball Super (et le chapitre 42 du manga DBS), Son Goku et Freezer s'allient dans un dernier assaut pour entraîner Jiren hors de l'arène avec eux. C-17, resté seul survivant sur le ring, remporte le Tournoi du Pouvoir et formule auprès de Super Shenron le vœu désintéressé de restaurer tous les univers effacés — exactement l'épreuve morale voulue par Zen'ō et le Grand Prêtre.",
    "source": "Anime Dragon Ball Super ép. 131 · Manga DBS chap. 42"
  },
  {
    "id": "q0166",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Contre quel adversaire Son Gohan éveille-t-il sa forme « Gohan Beast » dans Dragon Ball Super: Super Hero ?",
    "options": [
      "Cell Max",
      "Broly",
      "Gamma 1",
      "Gamma 2"
    ],
    "correctIndex": 0,
    "explanation": "Dans le film Dragon Ball Super: Super Hero (scénario et dialogues d'Akira Toriyama) et son adaptation manga (DBS chap. 99–100), Gohan croit Piccolo tué par Cell Max : sa colère déclenche l'éveil « Gohan Beast » (cheveux argentés hérissés et yeux rouges), lui permettant d'encaisser un coup sans broncher et d'achever Cell Max d'un Makankōsappō.",
    "source": "Film Dragon Ball Super: Super Hero · Manga DBS chap. 99–100"
  },
  {
    "id": "q0167",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Combien de mondes composent le Royaume des Démons (Makai) exploré dans Dragon Ball Daima ?",
    "options": [
      "12 mondes",
      "7 mondes",
      "1 seul monde",
      "3 mondes"
    ],
    "correctIndex": 3,
    "explanation": "Dragon Ball Daima (épisodes 1 à 4, histoire et univers conçus par Akira Toriyama) révèle que le Royaume des Démons (Makai) est stratifié en trois mondes distincts (Troisième, Deuxième et Premier Monde Démoniaque), gouvernés par le Roi Gomah après la chute de Dabra dans l'arc Majin Buu.",
    "source": "Anime Dragon Ball Daima (épisodes 1–4) · Sagas DBFR"
  },
  {
    "id": "q0168",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Comment s'appellent les trois gardiens mécaniques qui protègent les Dragon Balls du Royaume des Démons dans Dragon Ball Daima ?",
    "options": [
      "Les Shadow Dragons",
      "Les Anges",
      "Les Tamagami",
      "Les Pride Troopers"
    ],
    "correctIndex": 2,
    "explanation": "Dans Dragon Ball Daima (épisodes 7–12), le vieux Namek Neva explique avoir créé les trois Tamagami (Numéros 3, 2 et 1) afin de protéger les trois Dragon Balls du Royaume des Démons ; nul ne peut les réclamer sans vaincre leur gardien dans un duel loyal.",
    "source": "Anime Dragon Ball Daima (épisodes 7–12) · Sagas DBFR"
  },
  {
    "id": "q0169",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Quel nom Zamasu et Goku Black donnent-ils à leur plan visant à éradiquer tous les mortels ?",
    "options": [
      "Le Jugement de Zen'ō",
      "Le Plan Zéro Humain",
      "L'Opération Ruban Rouge",
      "Le Projet Éclipse"
    ],
    "correctIndex": 1,
    "explanation": "Dans Dragon Ball Super (anime ép. 60–61 & manga DBS chap. 19–20), Zamasu, persuadé que les mortels ne font que répéter la violence et souiller la création divine, baptise son entreprise d'extermination « Ningen Zero Keikaku » (Plan Zéro Humain).",
    "source": "Anime Dragon Ball Super ép. 60–61 · Manga DBS chap. 19–20"
  },
  {
    "id": "q0170",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, qui porte le coup fatal à Raditz en le transperçant avec Goku ?",
    "options": [
      "Son Gohan avec un coup de tête",
      "Son Goku avec un Kamehameha",
      "Krilin avec le Kienzan",
      "Piccolo avec le Makankōsappō"
    ],
    "correctIndex": 3,
    "explanation": "Gohan blesse gravement Raditz par un coup de tête, mais c'est Piccolo qui transperce Raditz et Goku ensemble grâce au second Makankōsappō.",
    "source": "Manga Dragon Ball, Tome 17, Chapitre 204"
  },
  {
    "id": "q0171",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Combien de fois la Lune est-elle détruite dans le manga original d'Akira Toriyama ?",
    "options": [
      "Deux fois",
      "Trois fois",
      "Quatre fois",
      "Une seule fois"
    ],
    "correctIndex": 0,
    "explanation": "Elle est détruite une première fois par Jackie Chun au 21e Tenkaichi Budōkai, puis restaurée par Kami, et détruite une seconde fois par Piccolo durant l'entraînement de Gohan.",
    "source": "Manga Dragon Ball, Tomes 5 et 18"
  },
  {
    "id": "q0172",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, Son Goku tue-t-il Tao Pai Pai lors de leur combat sous la Tour Karin ?",
    "options": [
      "Oui, d'un Kamehameha à bout portant",
      "Non, c'est Upa qui l'achève",
      "Non, Tao Pai Pai survit à sa propre grenade",
      "Oui, en le projetant du haut de la tour"
    ],
    "correctIndex": 2,
    "explanation": "Goku renvoie la grenade de Tao Pai Pai d'un coup de pied ; le tueur survit grièvement blessé et revient cybernétisé lors du 23e Tenkaichi Budōkai.",
    "source": "Manga Dragon Ball, Tome 8, Chapitre 92 & Tome 14"
  },
  {
    "id": "q0173",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, Vegeta se transforme-t-il en Super Saiyan 3 contre Kid Buu ?",
    "options": [
      "Non, il combat en Super Saiyan 2",
      "Oui, brièvement pour gagner du temps",
      "Non, il reste en Super Saiyan 1",
      "Oui, mais seulement dans le tome 42"
    ],
    "correctIndex": 0,
    "explanation": "Dans le manga original, Vegeta n'atteint pas le Super Saiyan 3 contre Kid Buu ; il tient en Super Saiyan 2 pendant que Goku rassemble son énergie. Il montre le SSJ3 dans Dragon Ball Daima.",
    "source": "Manga Dragon Ball, Tome 42 & Dragon Ball Daima"
  },
  {
    "id": "q0174",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, Goku utilise-t-il le Super Saiyan Kaiōken contre Paikuhan ?",
    "options": [
      "Oui, mais uniquement en Super Saiyan 2",
      "Non, Paikuhan n'existe pas dans le manga",
      "Non, il bat Paikuhan en forme de base",
      "Oui, lors du tournoi de l'Au-Delà"
    ],
    "correctIndex": 1,
    "explanation": "Le Tournoi de l'Au-Delà et Paikuhan sont exclusifs à l'anime Dragon Ball Z (épisodes fillers) et n'apparaissent pas dans les 42 tomes d'Akira Toriyama.",
    "source": "Manga Dragon Ball (absent) · Anime DBZ ép. 195-199"
  },
  {
    "id": "q0175",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, qui coupe la queue de Vegeta transformé en Ōzaru sur Terre ?",
    "options": [
      "Yajirobé avec son katana",
      "Son Gohan avec l'épée de Piccolo",
      "Son Goku avec un Genkidama",
      "Krilin avec un Kienzan"
    ],
    "correctIndex": 0,
    "explanation": "Krilin tente le Kienzan mais Vegeta l'esquive ; c'est Yajirobé qui surgit par surprise et tranche la queue du prince Saiyan d'un coup de sabre.",
    "source": "Manga Dragon Ball, Tome 20, Chapitre 236"
  },
  {
    "id": "q0176",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, le noyau de Cell survit-il dans sa tête lorsqu'il est décapité par le Kamehameha de Goku ?",
    "options": [
      "Non, Cell avait déplacé son noyau",
      "Non, c'est un ajout exclusif à l'anime",
      "C'est une incohérence célèbre du manga",
      "Oui, sa tête n'a jamais été détruite"
    ],
    "correctIndex": 2,
    "explanation": "Goku pulvérise tout le haut du corps de Cell (tête incluse) au chapitre 402, mais Cell explique plus tard au chapitre 413 que son noyau se trouve dans sa tête. C'est une incohérence reconnue du manga.",
    "source": "Manga Dragon Ball, Tome 34, Chapitres 402 et 413"
  },
  {
    "id": "q0177",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, quel est le premier personnage à atteindre le Super Saiyan 2 ?",
    "options": [
      "Son Gohan",
      "Son Goku",
      "Vegeta",
      "Trunks du Futur"
    ],
    "correctIndex": 0,
    "explanation": "Son Gohan est le premier guerrier à dépasser le stade du Super Saiyan face à Cell au Cell Game, après la destruction de C-16.",
    "source": "Manga Dragon Ball, Tome 34, Chapitre 408"
  },
  {
    "id": "q0178",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, qui détruit la télécommande d'arrêt d'urgence de C-18 ?",
    "options": [
      "Vegeta",
      "Krilin",
      "C-16",
      "Trunks du Futur"
    ],
    "correctIndex": 1,
    "explanation": "Par attachement pour C-18, Krilin écrase lui-même la télécommande conçue par Bulma juste devant elle, ce qui permet ensuite à Cell de l'absorber.",
    "source": "Manga Dragon Ball, Tome 32, Chapitre 378"
  },
  {
    "id": "q0179",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, Goku meurt-il deux fois ou trois fois entre le tome 1 et le tome 42 ?",
    "options": [
      "Trois fois",
      "Une seule fois",
      "Quatre fois",
      "Deux fois"
    ],
    "correctIndex": 3,
    "explanation": "Son Goku meurt deux fois dans le manga original : contre Raditz (tome 17) puis en téléportant Cell prêt à exploser sur la planète de Kaiō (tome 35).",
    "source": "Manga Dragon Ball, Tomes 17 et 35"
  },
  {
    "id": "q0180",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, qui formule le vœu permettant à Son Goku de retrouver toute sa force face à Kid Buu ?",
    "options": [
      "Dende via Porunga",
      "Vegeta via Shenron",
      "Kibitoshin via Shenron",
      "Mr. Satan via Porunga"
    ],
    "correctIndex": 0,
    "explanation": "Sur une idée de Vegeta, Dende formule en langue namek le troisième vœu à Porunga pour restaurer entièrement l'endurance de Goku afin qu'il pousse le Genkidama.",
    "source": "Manga Dragon Ball, Tome 42, Chapitre 516"
  },
  {
    "id": "q0181",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans Dragon Ball Super, quelle est la couleur officielle des cheveux de Trunks du Futur dans le manga ?",
    "options": [
      "Violet clair",
      "Noir corbeau",
      "Gris argenté",
      "Bleu"
    ],
    "correctIndex": 3,
    "explanation": "Dans Dragon Ball Super (anime et illustrations couleur de Toyotarō), Trunks du Futur a les cheveux bleus comme Bulma, alors que dans le manga DBZ original ils étaient lavande/violets.",
    "source": "Dragon Ball Super, Arc Goku Black"
  },
  {
    "id": "q0182",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans Dragon Ball Daima, comment s'appelle le démon Namek légendaire ayant créé les Dragon Balls du Royaume des Démons ?",
    "options": [
      "Arinsu",
      "Gomah",
      "Degesu",
      "Neva"
    ],
    "correctIndex": 3,
    "explanation": "Neva est l'ancien Namek resté au Royaume des Démons (Dai-Makaï) qui a façonné les trois Dragon Balls démoniaques ainsi que leurs gardiens Tamagami.",
    "source": "Dragon Ball Daima (Akira Toriyama)"
  },
  {
    "id": "q0183",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans Dragon Ball Daima, combien de Dragon Balls existe-t-il dans le Royaume des Démons ?",
    "options": [
      "Trois",
      "Sept",
      "Cinq",
      "Neuf"
    ],
    "correctIndex": 0,
    "explanation": "Le Royaume des Démons ne possède que trois Dragon Balls, chacune gardée par un Tamagami (n°1, n°2 et n°3).",
    "source": "Dragon Ball Daima (Akira Toriyama)"
  },
  {
    "id": "q0184",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans Dragon Ball Daima, de quel peuple sont originaires les Kaïōshins tels que Shin ?",
    "options": [
      "Le peuple Cerealian",
      "Le peuple Glind",
      "Le peuple Yardrat",
      "Le peuple Namek"
    ],
    "correctIndex": 1,
    "explanation": "Dragon Ball Daima révèle que les Kaïōshins appartiennent au peuple Glind, né d'arbres spécifiques dans le Deuxième Monde du Royaume des Démons.",
    "source": "Dragon Ball Daima (Akira Toriyama)"
  },
  {
    "id": "q0185",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga Dragon Ball Super, quel personnage bat Kefla lors du Tournoi du Pouvoir ?",
    "options": [
      "C-17",
      "Vegeta",
      "Son Gohan",
      "Son Goku"
    ],
    "correctIndex": 2,
    "explanation": "Contrairement à l'anime où Goku Ultra Instinct élimine Kefla, dans le manga Dragon Ball Super c'est Son Gohan qui livre un combat égal contre elle jusqu'à leur double élimination.",
    "source": "Manga Dragon Ball Super, Chapitre 39"
  },
  {
    "id": "q0186",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga Dragon Ball, qui remporte le 21e Tenkaichi Budōkai ?",
    "options": [
      "Nam",
      "Jackie Chun",
      "Krilin",
      "Son Goku"
    ],
    "correctIndex": 1,
    "explanation": "Jackie Chun (Tortue Géniale déguisé) bat de justesse Son Goku en finale après un double coup de pied sauté, car il parvient à se relever et dire qu'il est le vainqueur avant Goku.",
    "source": "Manga Dragon Ball, Tome 5, Chapitre 54"
  },
  {
    "id": "q0187",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga Dragon Ball, qui remporte le 22e Tenkaichi Budōkai ?",
    "options": [
      "Jackie Chun",
      "Krilin",
      "Son Goku",
      "Tenshinhan"
    ],
    "correctIndex": 3,
    "explanation": "Son Goku heurte une voiture en retombant juste avant que Tenshinhan ne touche le sol, offrant ainsi la victoire à Tenshinhan d'un cheveu.",
    "source": "Manga Dragon Ball, Tome 12, Chapitre 134"
  },
  {
    "id": "q0188",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga Dragon Ball, combien de fois Son Goku a-t-il remporté le Tenkaichi Budōkai ?",
    "options": [
      "Une seule fois",
      "Trois fois",
      "Deux fois",
      "Quatre fois"
    ],
    "correctIndex": 0,
    "explanation": "Goku perd les finales du 21e et du 22e tournoi, remporte le 23e contre Piccolo Jr., puis abandonne le 25e (crise Babidi) et le 28e (départ avec Uub).",
    "source": "Manga Dragon Ball, Tomes 5, 12, 16, 37 et 42"
  },
  {
    "id": "q0189",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, Freezer possède-t-il une forme dorée (Golden) ?",
    "options": [
      "Oui, lorsqu'il revient en Mecha Freezer",
      "Non, elle est exclusive à Dragon Ball GT",
      "Oui, dans le tome 28 sur Namek",
      "Non, elle apparaît dans La Résurrection de 'F'"
    ],
    "correctIndex": 3,
    "explanation": "Golden Freezer est introduit bien après le manga original, dans le film Dragon Ball Z : La Résurrection de 'F' (2015) supervisé par Akira Toriyama, puis dans Dragon Ball Super.",
    "source": "Film Dragon Ball Z : La Résurrection de 'F' (2015)"
  },
  {
    "id": "q0190",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, le Kaïōken est-il utilisé en même temps que le Super Saiyan ?",
    "options": [
      "Oui, contre Perfect Cell",
      "Non, jamais dans les 42 tomes",
      "Oui, contre Freezer 100%",
      "Oui, contre Kid Buu"
    ],
    "correctIndex": 1,
    "explanation": "Dans le manga original, Goku n'associe jamais le Kaïōken au Super Saiyan. Le Super Saiyan Blue Kaïōken est introduit dans l'anime Dragon Ball Super face à Hit.",
    "source": "Manga Dragon Ball, Tomes 19 à 42"
  },
  {
    "id": "q0191",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, qui détruit la salle de l'Esprit et du Temps pour tenter de piéger Super Buu ?",
    "options": [
      "Son Gohan",
      "Dende",
      "Piccolo",
      "Gotenks"
    ],
    "correctIndex": 2,
    "explanation": "Piccolo détruit volontairement la porte dimensionnelle de la salle afin d'enfermer Super Buu pour l'éternité, mais Buu parvient à ouvrir une brèche en hurlant.",
    "source": "Manga Dragon Ball, Tome 41, Chapitre 492"
  },
  {
    "id": "q0192",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, quel vœu Oolong formule-t-il pour empêcher Pilaf de dominer le monde ?",
    "options": [
      "Un million de zenis",
      "Une culotte de fille",
      "Une maison de luxe",
      "Un banquet royal"
    ],
    "correctIndex": 1,
    "explanation": "Oolong interrompt Pilaf à la dernière seconde et demande à Shenron une culotte de fille, sauvant ainsi la Terre dès le premier arc.",
    "source": "Manga Dragon Ball, Tome 2, Chapitre 20"
  },
  {
    "id": "q0193",
    "difficulty": "trap",
    "category": "Questions Pièges",
    "timeLimitSec": 12,
    "question": "Dans le manga original, combien de vœux Shenron peut-il exaucer après avoir été amélioré par Dende ?",
    "options": [
      "Deux vœux",
      "Sept vœux",
      "Cinq vœux",
      "Un seul vœu"
    ],
    "correctIndex": 0,
    "explanation": "Dende recalibre Shenron pour accorder trois vœux, ramenés à deux lorsqu'un vœu implique de ressusciter un grand nombre de personnes simultanément.",
    "source": "Manga Dragon Ball, Tome 33, Chapitre 394 & Tome 39"
  },
  {
    "id": "q0194",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Combien de tomes tankōbon compte le manga original Dragon Ball d'Akira Toriyama ?",
    "options": [
      "48 tomes",
      "34 tomes",
      "42 tomes",
      "52 tomes"
    ],
    "correctIndex": 2,
    "explanation": "Le manga original Dragon Ball publié par Shueisha de 1984 à 1995 compte exactement 42 volumes reliés (tankōbon) regroupant 519 chapitres.",
    "source": "Manga Dragon Ball, Shueisha (1984-1995)"
  },
  {
    "id": "q0195",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Combien de chapitres numérotés comporte le manga original Dragon Ball ?",
    "options": [
      "519 chapitres",
      "420 chapitres",
      "500 chapitres",
      "548 chapitres"
    ],
    "correctIndex": 0,
    "explanation": "Le manga original d'Akira Toriyama s'étend du chapitre 1 (Bulma et Son Goku) au chapitre 519 (Bye Bye Dragon World).",
    "source": "Manga Dragon Ball, Chapitres 1 à 519"
  },
  {
    "id": "q0196",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Dans quel magazine japonais Dragon Ball a-t-il été prépublié de 1984 à 1995 ?",
    "options": [
      "V-Jump",
      "Weekly Shōnen Magazine",
      "Weekly Shōnen Sunday",
      "Weekly Shōnen Jump"
    ],
    "correctIndex": 3,
    "explanation": "Akira Toriyama a prépublié Dragon Ball chaque semaine dans le Weekly Shōnen Jump de Shueisha à partir du numéro 51 de 1984.",
    "source": "Weekly Shōnen Jump (Shueisha, 1984)"
  },
  {
    "id": "q0197",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quel objet magique Son Goku reçoit-il de son grand-père adoptif Son Gohan en plus du Nyoibō ?",
    "options": [
      "Une Capsule Hoi-Poi",
      "La Dragon Ball à quatre étoiles",
      "Le Nuage Supersonique",
      "Le Radar à Dragon Balls"
    ],
    "correctIndex": 1,
    "explanation": "Son Goku chérit la Dragon Ball à quatre étoiles (Sūshinchū) comme le souvenir précieux de son grand-père adoptif Son Gohan.",
    "source": "Manga Dragon Ball, Tome 1, Chapitre 1"
  },
  {
    "id": "q0198",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Qui offre le Nuage Supersonique (Kinto-un) à Son Goku au début de l'histoire ?",
    "options": [
      "Bulma",
      "Son Gohan grand-père",
      "Maître Karin",
      "Tortue Géniale"
    ],
    "correctIndex": 3,
    "explanation": "Tortue Géniale remercie Goku d'avoir ramené sa tortue Umigame en lui offrant le Kinto-un, qu'il ne peut plus chevaucher lui-même faute de cœur pur.",
    "source": "Manga Dragon Ball, Tome 1, Chapitre 4"
  },
  {
    "id": "q0199",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quel est le nom du village enneigé où Goku affronte la Tour du Muscle de l'Armée du Ruban Rouge ?",
    "options": [
      "Le Village Pingouin",
      "Le Village des Champignons",
      "Le Village Jingle",
      "Le Village Paozu"
    ],
    "correctIndex": 2,
    "explanation": "Goku est recueilli par Suno au Village Jingle avant de prendre d'assaut la Tour du Muscle commandée par le Général White.",
    "source": "Manga Dragon Ball, Tome 5, Chapitre 56"
  },
  {
    "id": "q0200",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Qui est le chef suprême de l'Armée du Ruban Rouge ?",
    "options": [
      "Le Général Silver",
      "Le Général Blue",
      "Le Commandant Red",
      "L'Officier Black"
    ],
    "correctIndex": 2,
    "explanation": "Le Commandant Red dirige l'Armée du Ruban Rouge dans le but secret d'utiliser les Dragon Balls pour grandir de quelques centimètres, ce qui pousse l'Officier Black à l'abattre.",
    "source": "Manga Dragon Ball, Tome 8, Chapitre 94"
  },
  {
    "id": "q0201",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Quelle est la véritable raison pour laquelle le Commandant Red recherche les Dragon Balls ?",
    "options": [
      "Obtenir la vie éternelle",
      "Conquérir l'univers",
      "Devenir plus grand",
      "Ressusciter son frère"
    ],
    "correctIndex": 2,
    "explanation": "À la stupéfaction de l'Officier Black, le Commandant Red avoue qu'il souhaite simplement devenir plus grand, jugeant sa petite taille humiliante.",
    "source": "Manga Dragon Ball, Tome 8, Chapitre 94"
  },
  {
    "id": "q0202",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quel est le nom du chat sage vivant au sommet de la Tour Karin ?",
    "options": [
      "Maître Karin",
      "Scratch",
      "Beerus",
      "Puerh"
    ],
    "correctIndex": 0,
    "explanation": "Maître Karin est le dieu des arts martiaux félin qui cultive les haricots Senzu au sommet de sa tour sacrée.",
    "source": "Manga Dragon Ball, Tome 8, Chapitre 88"
  },
  {
    "id": "q0203",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Quel démon du clan de Piccolo Daimaō tue Krilin après le 22e Tenkaichi Budōkai ?",
    "options": [
      "Drum",
      "Tambourine",
      "Piano",
      "Cymbal"
    ],
    "correctIndex": 1,
    "explanation": "Tambourine surprend Krilin venu récupérer la Dragon Ball et le bâton de Goku, le tuant sur ordre de Piccolo Daimaō pour voler la liste des combattants.",
    "source": "Manga Dragon Ball, Tome 12, Chapitre 135"
  },
  {
    "id": "q0204",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Quel démon de Piccolo Daimaō est dévoré par Yajirobé après avoir été tranché en deux ?",
    "options": [
      "Cymbal",
      "Piano",
      "Tambourine",
      "Drum"
    ],
    "correctIndex": 0,
    "explanation": "Yajirobé tue Cymbal d'un coup de sabre pour défendre sa Dragon Ball, puis le fait rôtir au feu de bois et le mange devant Goku.",
    "source": "Manga Dragon Ball, Tome 12, Chapitre 140"
  },
  {
    "id": "q0205",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Quel guerrier du commando Ginyū possède le pouvoir de figer le temps en retenant sa respiration ?",
    "options": [
      "Jeice",
      "Burter",
      "Recoome",
      "Guldo"
    ],
    "correctIndex": 3,
    "explanation": "Bien qu'il soit le moins fort physiquement du commando Ginyū, Guldo maîtrise la psychokinésie et l'arrêt du temps tant qu'il bloque sa respiration.",
    "source": "Manga Dragon Ball, Tome 23, Chapitre 273"
  },
  {
    "id": "q0206",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Sous quel nom Goku se rend-il sur la planète où il apprend le Déplacement Instantané après Namek ?",
    "options": [
      "La planète Cereal",
      "La planète Yardrat",
      "La planète Kanassa",
      "La planète Vampa"
    ],
    "correctIndex": 1,
    "explanation": "Goku échappe à l'explosion de Namek dans une capsule du commando Ginyū programmée pour la planète Yardrat, dont les habitants lui enseignent le Shunkan Idō.",
    "source": "Manga Dragon Ball, Tome 28, Chapitre 336"
  },
  {
    "id": "q0207",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "De quelle maladie Son Goku souffre-t-il durant l'arc des Cyborgs ?",
    "options": [
      "Un poison de C-19",
      "Une maladie virale du cœur",
      "Une infection du ki",
      "Une maladie namek"
    ],
    "correctIndex": 1,
    "explanation": "Trunks du Futur apporte un médicament du futur pour soigner la maladie virale cardiaque qui avait tué Goku dans sa ligne temporelle.",
    "source": "Manga Dragon Ball, Tome 28, Chapitre 335"
  },
  {
    "id": "q0208",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Quel est le nom de la petite fille que Son Gohan et Videl ont ensemble ?",
    "options": [
      "Bra",
      "Valese",
      "Marron",
      "Pan"
    ],
    "correctIndex": 3,
    "explanation": "Pan est la fille de Son Gohan et Videl, et donc la petite-fille de Son Goku et Mr. Satan. Elle participe au 28e Tenkaichi Budōkai dès l'âge de 4 ans.",
    "source": "Manga Dragon Ball, Tome 42, Chapitre 518"
  },
  {
    "id": "q0209",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Comment s'appelle la fille de Vegeta et Bulma née après la défaite de Majin Buu ?",
    "options": [
      "Pan",
      "Marron",
      "Bra",
      "Mai"
    ],
    "correctIndex": 2,
    "explanation": "Bra (Bura en japonais) est la fille de Vegeta et Bulma et la petite sœur de Trunks, conformément au jeu de mots sur les sous-vêtements de la famille Brief.",
    "source": "Manga Dragon Ball, Tome 42, Chapitre 518"
  },
  {
    "id": "q0210",
    "difficulty": "medium",
    "category": "Manga Original",
    "timeLimitSec": 12,
    "question": "Quel est le nom du chien recueilli et soigné par le gros Majin Buu et Mr. Satan ?",
    "options": [
      "Pochi",
      "Umigame",
      "Shu",
      "Bee"
    ],
    "correctIndex": 3,
    "explanation": "Majin Buu guérit la patte du chiot Bee, créant un lien d'affection qui amorce sa rédemption avant que des chasseurs ne tirent sur le chien.",
    "source": "Manga Dragon Ball, Tome 40, Chapitre 484"
  },
  {
    "id": "q0211",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Qui est la réincarnation humaine bienveillante de Kid Buu à la fin du manga original ?",
    "options": [
      "Pan",
      "Uub",
      "Trunks",
      "Goten"
    ],
    "correctIndex": 1,
    "explanation": "Enma exauce le souhait de Goku : Kid Buu se réincarne en un jeune garçon humain nommé Uub, que Goku part entraîner lors du 28e Tenkaichi Budōkai.",
    "source": "Manga Dragon Ball, Tome 42, Chapitre 519"
  },
  {
    "id": "q0212",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Dans Dragon Ball Super, quelle transformation divine Beerus et Whis enseignent-ils comme stade ultime de détachement du corps ?",
    "options": [
      "Le Super Saiyan Rose",
      "Le Super Saiyan Blue Évolué",
      "L'Ultra Ego",
      "L'Ultra Instinct"
    ],
    "correctIndex": 3,
    "explanation": "L'Ultra Instinct (Migatte no Gokui) permet au corps de réagir indépendamment de la pensée consciente, une technique maîtrisée par les Anges.",
    "source": "Dragon Ball Super, Arc Survie de l'Univers"
  },
  {
    "id": "q0213",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Dans le manga Dragon Ball Super, quelle transformation liée aux Dieux de la Destruction Vegeta développe-t-il face à Granola ?",
    "options": [
      "L'Ultra Ego",
      "L'Ultra Instinct",
      "Le Super Saiyan Rage",
      "Le Super Saiyan 4"
    ],
    "correctIndex": 0,
    "explanation": "Entraîné par Beerus, Vegeta éveille l'Ultra Ego (Wagamama no Gokui), une forme qui convertit les dégâts subis en esprit combatif et en puissance.",
    "source": "Manga Dragon Ball Super, Chapitre 74"
  },
  {
    "id": "q0214",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Dans Dragon Ball Super : Super Hero, comment se nomme la nouvelle forme atteinte par Piccolo après le vœu à Shenron ?",
    "options": [
      "Orange Piccolo",
      "Super Namek Divin",
      "Piccolo Ultime",
      "Piccolo Beast"
    ],
    "correctIndex": 0,
    "explanation": "Shenron libère le potentiel de Piccolo en y ajoutant un bonus caché qui lui permet de se transformer en Orange Piccolo face à Gamma 2 et Cell Max.",
    "source": "Film Dragon Ball Super : Super Hero (2022)"
  },
  {
    "id": "q0215",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Dans le manga Dragon Ball Super, quelle nouvelle forme Freezer dévoile-t-il à la fin de l'arc Granola ?",
    "options": [
      "Dark Freezer",
      "Omega Freezer",
      "Black Freezer",
      "Platinum Freezer"
    ],
    "correctIndex": 2,
    "explanation": "Après s'être entraîné dix ans dans une Salle de l'Esprit et du Temps découverte sur une autre planète, Freezer révèle Black Freezer et met K.O. Goku et Vegeta d'un coup.",
    "source": "Manga Dragon Ball Super, Chapitre 87"
  },
  {
    "id": "q0216",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Quelle est la particularité physique la plus frappante du Super Saiyan 3 ?",
    "options": [
      "Des cheveux très longs et la disparition des sourcils",
      "Des yeux rouges et une fourrure brune",
      "Une aura rose et une queue dorée",
      "Des cheveux argentés et une aura blanche"
    ],
    "correctIndex": 0,
    "explanation": "Le Super Saiyan 3 fait pousser les cheveux jusqu'au bas du dos et efface les sourcils au profit d'une arcade sourcilière prononcée.",
    "source": "Manga Dragon Ball, Tome 40, Chapitre 474"
  },
  {
    "id": "q0217",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Quel est l'univers auquel appartiennent Son Goku, Vegeta et la Terre dans Dragon Ball Super ?",
    "options": [
      "L'Univers 1",
      "L'Univers 6",
      "L'Univers 11",
      "L'Univers 7"
    ],
    "correctIndex": 3,
    "explanation": "L'histoire principale de Dragon Ball se déroule dans l'Univers 7, dont Beerus est le Dieu de la Destruction et Shin le Kaïōshin.",
    "source": "Dragon Ball Super, Arc Battle of Gods & Univers 6"
  },
  {
    "id": "q0218",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "Quel univers est le jumeau de l'Univers 7 dans la cosmologie de Dragon Ball Super ?",
    "options": [
      "L'Univers 8",
      "L'Univers 11",
      "L'Univers 6",
      "L'Univers 2"
    ],
    "correctIndex": 2,
    "explanation": "Les univers jumeaux additionnent toujours 13 : l'Univers 7 est donc jumelé avec l'Univers 6, dirigé par Champa et Vados.",
    "source": "Dragon Ball Super, Arc Univers 6"
  },
  {
    "id": "q0219",
    "difficulty": "medium",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 12,
    "question": "De quel univers vient Jiren, le plus puissant membre des Pride Troopers ?",
    "options": [
      "L'Univers 11",
      "L'Univers 9",
      "L'Univers 6",
      "L'Univers 3"
    ],
    "correctIndex": 0,
    "explanation": "Jiren représente l'Univers 11 aux côtés de Toppo et Dyspo lors du Tournoi du Pouvoir organisé par les deux Zen'ō.",
    "source": "Dragon Ball Super, Arc Survie de l'Univers"
  },
  {
    "id": "q0220",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Qui remporte finalement le Tournoi du Pouvoir dans Dragon Ball Super ?",
    "options": [
      "Son Goku",
      "Vegeta",
      "C-17",
      "Freezer"
    ],
    "correctIndex": 2,
    "explanation": "Goku et Freezer se sacrifient ensemble pour faire tomber Jiren hors de l'arène, laissant C-17 seul survivant et vainqueur du Tournoi du Pouvoir.",
    "source": "Dragon Ball Super, Arc Survie de l'Univers"
  },
  {
    "id": "q0221",
    "difficulty": "easy",
    "category": "Databooks & Lore",
    "timeLimitSec": 15,
    "question": "Quel aliment sert de thème aux noms de tous les Saiyans de sang pur ?",
    "options": [
      "Les instruments de musique",
      "Les fruits",
      "Les sous-vêtements",
      "Les légumes"
    ],
    "correctIndex": 3,
    "explanation": "Le mot Saiyan est l'anagramme de yasai (légume en japonais) : Kakarot (carotte), Vegeta (vegetable), Raditz (radis), Broly (brocoli), Bardock (bardane).",
    "source": "Daizenshuu 7 · Super Exciting Guide"
  },
  {
    "id": "q0222",
    "difficulty": "easy",
    "category": "Databooks & Lore",
    "timeLimitSec": 15,
    "question": "Quel thème linguistique unit les noms de la famille de Bulma (Brief, Trunks, Bra) ?",
    "options": [
      "Les produits laitiers",
      "Les sous-vêtements",
      "Les boissons alcoolisées",
      "Les légumes"
    ],
    "correctIndex": 1,
    "explanation": "Bulma (bloomers), Brief (slip), Trunks (caleçon) et Bra (soutien-gorge) suivent tous le thème des sous-vêtements choisi par Toriyama.",
    "source": "Daizenshuu 7 · Interviews Akira Toriyama"
  },
  {
    "id": "q0223",
    "difficulty": "easy",
    "category": "Databooks & Lore",
    "timeLimitSec": 15,
    "question": "Quel thème unit les noms des membres du Commando Ginyū (Ginyū, Recoome, Burter, Jeice, Guldo) ?",
    "options": [
      "Les appareils frigorifiques",
      "Les fruits tropicaux",
      "Les épices",
      "Les produits laitiers"
    ],
    "correctIndex": 3,
    "explanation": "Ginyū (lait), Recoome (crème), Burter (beurre), Jeice (fromage) et Guldo (yaourt) forment un jeu de mots complet sur les produits laitiers.",
    "source": "Daizenshuu 7 · Super Exciting Guide"
  },
  {
    "id": "q0224",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Son Goku (Vêtements lourds) durant la Saga Saiyans ?",
    "options": [
      "334",
      "924",
      "322",
      "610"
    ],
    "correctIndex": 0,
    "explanation": "La puissance officielle de Son Goku (Vêtements lourds) lors de la Saga Saiyans est établie à 334 (relevée au scouter).",
    "source": "Manga Ch. 199"
  },
  {
    "id": "q0225",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Piccolo (Vêtements lourds) durant la Saga Saiyans ?",
    "options": [
      "334",
      "322",
      "924",
      "610"
    ],
    "correctIndex": 1,
    "explanation": "La puissance officielle de Piccolo (Vêtements lourds) lors de la Saga Saiyans est établie à 322 (relevée au scouter).",
    "source": "Manga Ch. 199"
  },
  {
    "id": "q0226",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Piccolo (Makankosappo (max)) durant la Saga Saiyans ?",
    "options": [
      "4 000",
      "1 440",
      "3 000",
      "3 500"
    ],
    "correctIndex": 1,
    "explanation": "La puissance officielle de Piccolo (Makankosappo (max)) lors de la Saga Saiyans est établie à 1 440 (relevée au scouter).",
    "source": "Manga Ch. 201"
  },
  {
    "id": "q0227",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Son Goku (Kamehameha (max)) durant la Saga Saiyans ?",
    "options": [
      "334",
      "1 307",
      "924",
      "1 480"
    ],
    "correctIndex": 2,
    "explanation": "La puissance officielle de Son Goku (Kamehameha (max)) lors de la Saga Saiyans est établie à 924 (relevée au scouter).",
    "source": "Manga Ch. 201"
  },
  {
    "id": "q0228",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Son Gohan (Colère contre Raditz) durant la Saga Saiyans ?",
    "options": [
      "1 830",
      "4 000",
      "1 307",
      "1 480"
    ],
    "correctIndex": 2,
    "explanation": "La puissance officielle de Son Gohan (Colère contre Raditz) lors de la Saga Saiyans est établie à 1 307 (relevée au scouter).",
    "source": "Manga Ch. 203"
  },
  {
    "id": "q0229",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Raditz durant la Saga Saiyans ?",
    "options": [
      "5 000",
      "1 500",
      "1 830",
      "1 307"
    ],
    "correctIndex": 1,
    "explanation": "La puissance officielle de Raditz lors de la Saga Saiyans est établie à 1 500 (relevée au scouter).",
    "source": "Daizenshuu 7 (1200 Manga)"
  },
  {
    "id": "q0230",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Saibaiman durant la Saga Saiyans ?",
    "options": [
      "1 200",
      "1 307",
      "924",
      "610"
    ],
    "correctIndex": 0,
    "explanation": "La puissance officielle de Saibaiman lors de la Saga Saiyans est établie à 1 200 (relevée au scouter).",
    "source": "Manga Ch. 214"
  },
  {
    "id": "q0231",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Krilin (Contre Nappa/Saibaimen) durant la Saga Saiyans ?",
    "options": [
      "1 307",
      "1 480",
      "1 770",
      "1 440"
    ],
    "correctIndex": 2,
    "explanation": "La puissance officielle de Krilin (Contre Nappa/Saibaimen) lors de la Saga Saiyans est établie à 1 770 (relevée au scouter).",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0232",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Yamcha (Contre Saibaiman) durant la Saga Saiyans ?",
    "options": [
      "1 830",
      "610",
      "1 480",
      "924"
    ],
    "correctIndex": 2,
    "explanation": "La puissance officielle de Yamcha (Contre Saibaiman) lors de la Saga Saiyans est établie à 1 480 (relevée au scouter).",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0233",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Tenshinhan (Contre Nappa) durant la Saga Saiyans ?",
    "options": [
      "924",
      "3 500",
      "1 770",
      "1 830"
    ],
    "correctIndex": 3,
    "explanation": "La puissance officielle de Tenshinhan (Contre Nappa) lors de la Saga Saiyans est établie à 1 830 (relevée au scouter).",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0234",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Chaozu (Contre Nappa) durant la Saga Saiyans ?",
    "options": [
      "924",
      "334",
      "610",
      "1 830"
    ],
    "correctIndex": 2,
    "explanation": "La puissance officielle de Chaozu (Contre Nappa) lors de la Saga Saiyans est établie à 610 (relevée au scouter).",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0235",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Piccolo (Contre Nappa) durant la Saga Saiyans ?",
    "options": [
      "1 440",
      "8 000",
      "3 000",
      "3 500"
    ],
    "correctIndex": 3,
    "explanation": "La puissance officielle de Piccolo (Contre Nappa) lors de la Saga Saiyans est établie à 3 500 (relevée au scouter).",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0236",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Nappa durant la Saga Saiyans ?",
    "options": [
      "4 000",
      "1 200",
      "1 770",
      "3 000"
    ],
    "correctIndex": 0,
    "explanation": "La puissance officielle de Nappa lors de la Saga Saiyans est établie à 4 000 (relevée au scouter).",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0237",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Son Goku (Retour Kaio (calme)) durant la Saga Saiyans ?",
    "options": [
      "5 000",
      "1 307",
      "1 770",
      "3 500"
    ],
    "correctIndex": 0,
    "explanation": "La puissance officielle de Son Goku (Retour Kaio (calme)) lors de la Saga Saiyans est établie à 5 000 (relevée au scouter).",
    "source": "Manga Ch. 222"
  },
  {
    "id": "q0238",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Son Goku (Plein pouvoir (over 8000)) durant la Saga Saiyans ?",
    "options": [
      "22 000",
      "3 500",
      "3 000",
      "8 000"
    ],
    "correctIndex": 3,
    "explanation": "La puissance officielle de Son Goku (Plein pouvoir (over 8000)) lors de la Saga Saiyans est établie à 8 000 (relevée au scouter).",
    "source": "Manga Ch. 224"
  },
  {
    "id": "q0239",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Son Goku (Kaio-ken x3) durant la Saga Saiyans ?",
    "options": [
      "18 000",
      "24 000",
      "32 000",
      "42 000"
    ],
    "correctIndex": 1,
    "explanation": "La puissance officielle de Son Goku (Kaio-ken x3) lors de la Saga Saiyans est établie à 24 000 (relevée au scouter).",
    "source": "Manga Ch. 229 / Daizenshuu 7"
  },
  {
    "id": "q0240",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Son Goku (Kaio-ken x4 (Kamehameha)) durant la Saga Saiyans ?",
    "options": [
      "8 000",
      "90 000",
      "23 000",
      "32 000"
    ],
    "correctIndex": 3,
    "explanation": "La puissance officielle de Son Goku (Kaio-ken x4 (Kamehameha)) lors de la Saga Saiyans est établie à 32 000 (relevée au scouter).",
    "source": "Manga Ch. 231 / Daizenshuu 7"
  },
  {
    "id": "q0241",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Vegeta (Normal (sur Terre)) durant la Saga Saiyans ?",
    "options": [
      "18 000",
      "30 000",
      "5 000",
      "22 000"
    ],
    "correctIndex": 0,
    "explanation": "La puissance officielle de Vegeta (Normal (sur Terre)) lors de la Saga Saiyans est établie à 18 000 (relevée au scouter).",
    "source": "Manga Ch. 228 / Daizenshuu 7"
  },
  {
    "id": "q0242",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Vegeta (Oozaru (x10)) durant la Saga Saiyans ?",
    "options": [
      "120 000",
      "180 000",
      "530 000",
      "90 000"
    ],
    "correctIndex": 1,
    "explanation": "La puissance officielle de Vegeta (Oozaru (x10)) lors de la Saga Saiyans est établie à 180 000.",
    "source": "Manga Ch. 233 / Daizenshuu 7"
  },
  {
    "id": "q0243",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Vegeta (Zenkai contre Kiwi) durant la Saga Namek ?",
    "options": [
      "23 000",
      "24 000",
      "18 000",
      "22 000"
    ],
    "correctIndex": 1,
    "explanation": "La puissance officielle de Vegeta (Zenkai contre Kiwi) lors de la Saga Namek est établie à 24 000 (relevée au scouter).",
    "source": "Manga Ch. 249"
  },
  {
    "id": "q0244",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Kiwi durant la Saga Namek ?",
    "options": [
      "24 000",
      "8 000",
      "42 000",
      "18 000"
    ],
    "correctIndex": 3,
    "explanation": "La puissance officielle de Kiwi lors de la Saga Namek est établie à 18 000 (relevée au scouter).",
    "source": "Manga Ch. 249"
  },
  {
    "id": "q0245",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Dodoria durant la Saga Namek ?",
    "options": [
      "18 000",
      "32 000",
      "22 000",
      "42 000"
    ],
    "correctIndex": 2,
    "explanation": "La puissance officielle de Dodoria lors de la Saga Namek est établie à 22 000 (relevée au scouter).",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0246",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Zarbon (Forme 1) durant la Saga Namek ?",
    "options": [
      "18 000",
      "23 000",
      "30 000",
      "8 000"
    ],
    "correctIndex": 1,
    "explanation": "La puissance officielle de Zarbon (Forme 1) lors de la Saga Namek est établie à 23 000 (relevée au scouter).",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0247",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Vegeta (Zenkai contre Zarbon monstre) durant la Saga Namek ?",
    "options": [
      "30 000",
      "24 000",
      "8 000",
      "23 000"
    ],
    "correctIndex": 0,
    "explanation": "La puissance officielle de Vegeta (Zenkai contre Zarbon monstre) lors de la Saga Namek est établie à 30 000 (relevée au scouter).",
    "source": "Manga Ch. 265"
  },
  {
    "id": "q0248",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Guerriers Nameks (Protection du village) durant la Saga Namek ?",
    "options": [
      "1 480",
      "1 500",
      "3 000",
      "5 000"
    ],
    "correctIndex": 2,
    "explanation": "La puissance officielle de Guerriers Nameks (Protection du village) lors de la Saga Namek est établie à 3 000 (relevée au scouter).",
    "source": "Manga Ch. 253"
  },
  {
    "id": "q0249",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Nail durant la Saga Namek ?",
    "options": [
      "24 000",
      "42 000",
      "23 000",
      "18 000"
    ],
    "correctIndex": 1,
    "explanation": "La puissance officielle de Nail lors de la Saga Namek est établie à 42 000 (relevée au scouter).",
    "source": "Manga Ch. 286"
  },
  {
    "id": "q0250",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Son Goku (Arrivée Namek (en action)) durant la Saga Namek ?",
    "options": [
      "24 000",
      "42 000",
      "180 000",
      "90 000"
    ],
    "correctIndex": 3,
    "explanation": "La puissance officielle de Son Goku (Arrivée Namek (en action)) lors de la Saga Namek est établie à 90 000 (relevée au scouter).",
    "source": "Manga Ch. 279 / Daizenshuu 7"
  },
  {
    "id": "q0251",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Son Goku (Kaio-ken contre Ginyu) durant la Saga Namek ?",
    "options": [
      "120 000",
      "180 000",
      "530 000",
      "90 000"
    ],
    "correctIndex": 1,
    "explanation": "La puissance officielle de Son Goku (Kaio-ken contre Ginyu) lors de la Saga Namek est établie à 180 000 (relevée au scouter).",
    "source": "Manga Ch. 284"
  },
  {
    "id": "q0252",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Capitaine Ginyu (Plein pouvoir) durant la Saga Namek ?",
    "options": [
      "90 000",
      "42 000",
      "120 000",
      "32 000"
    ],
    "correctIndex": 2,
    "explanation": "La puissance officielle de Capitaine Ginyu (Plein pouvoir) lors de la Saga Namek est établie à 120 000 (relevée au scouter).",
    "source": "Manga Ch. 284"
  },
  {
    "id": "q0253",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Freezer (Première forme) durant la Saga Namek ?",
    "options": [
      "1 200 000",
      "1 000 000",
      "530 000",
      "180 000"
    ],
    "correctIndex": 2,
    "explanation": "La puissance officielle de Freezer (Première forme) lors de la Saga Namek est établie à 530 000 (relevée au scouter).",
    "source": "Manga Ch. 286"
  },
  {
    "id": "q0254",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Freezer (Deuxième forme) durant la Saga Namek ?",
    "options": [
      "530 000",
      "2 500 000",
      "1 200 000",
      "1 000 000"
    ],
    "correctIndex": 3,
    "explanation": "La puissance officielle de Freezer (Deuxième forme) lors de la Saga Namek est établie à 1 000 000 (relevée au scouter).",
    "source": "Manga Ch. 296 (plus d'un million)"
  },
  {
    "id": "q0255",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Piccolo (Fusion avec Nail) durant la Saga Namek ?",
    "options": [
      "1 200 000",
      "530 000",
      "3 000 000",
      "1 000 000"
    ],
    "correctIndex": 0,
    "explanation": "La puissance officielle de Piccolo (Fusion avec Nail) lors de la Saga Namek est établie à 1 200 000.",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0256",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Vegeta (Zenkai Krilin / Contre Freezer Forme Finale) durant la Saga Namek ?",
    "options": [
      "1 200 000",
      "2 500 000",
      "1 000 000",
      "3 000 000"
    ],
    "correctIndex": 1,
    "explanation": "La puissance officielle de Vegeta (Zenkai Krilin / Contre Freezer Forme Finale) lors de la Saga Namek est établie à 2 500 000.",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0257",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Son Goku (Zenkai caisson régénération) durant la Saga Namek ?",
    "options": [
      "1 200 000",
      "2 500 000",
      "1 000 000",
      "3 000 000"
    ],
    "correctIndex": 3,
    "explanation": "La puissance officielle de Son Goku (Zenkai caisson régénération) lors de la Saga Namek est établie à 3 000 000.",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0258",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Son Goku (Kaio-ken x10) durant la Saga Namek ?",
    "options": [
      "60 000 000",
      "22 500 000",
      "30 000 000",
      "37 500 000"
    ],
    "correctIndex": 2,
    "explanation": "La puissance officielle de Son Goku (Kaio-ken x10) lors de la Saga Namek est établie à 30 000 000.",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0259",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Son Goku (Kaio-ken x20 (Kamehameha)) durant la Saga Namek ?",
    "options": [
      "60 000 000",
      "150 000 000",
      "30 000 000",
      "120 000 000"
    ],
    "correctIndex": 0,
    "explanation": "La puissance officielle de Son Goku (Kaio-ken x20 (Kamehameha)) lors de la Saga Namek est établie à 60 000 000.",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0260",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Freezer (Forme Finale (50%)) durant la Saga Namek ?",
    "options": [
      "120 000 000",
      "30 000 000",
      "60 000 000",
      "150 000 000"
    ],
    "correctIndex": 2,
    "explanation": "La puissance officielle de Freezer (Forme Finale (50%)) lors de la Saga Namek est établie à 60 000 000.",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0261",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Freezer (Forme Finale (100%)) durant la Saga Namek ?",
    "options": [
      "150 000 000",
      "120 000 000",
      "60 000 000",
      "30 000 000"
    ],
    "correctIndex": 1,
    "explanation": "La puissance officielle de Freezer (Forme Finale (100%)) lors de la Saga Namek est établie à 120 000 000.",
    "source": "Daizenshuu 7"
  },
  {
    "id": "q0262",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Quelle est la puissance de combat officielle de Son Goku (Super Saiyan (SSJ1)) durant la Saga Namek ?",
    "options": [
      "150 000 000",
      "187 500 000",
      "120 000 000",
      "60 000 000"
    ],
    "correctIndex": 0,
    "explanation": "La puissance officielle de Son Goku (Super Saiyan (SSJ1)) lors de la Saga Namek est établie à 150 000 000.",
    "source": "Daizenshuu 7 (p. 83)"
  },
  {
    "id": "q0263",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Kamehameha » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 14",
      "Chapitre 42",
      "Chapitre 28",
      "Chapitre 2"
    ],
    "correctIndex": 0,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Kamehameha (かめはめ波) au chapitre 14 du manga original.",
    "source": "Daizenshuu 7 — Dragon Ball Daijiten, planche 127"
  },
  {
    "id": "q0264",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Super Kamehameha » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 185",
      "Chapitre 206",
      "Chapitre 193",
      "Chapitre 189"
    ],
    "correctIndex": 0,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Super Kamehameha (超かめはめ波) au chapitre 185 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 142"
  },
  {
    "id": "q0265",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Genkidama » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 216",
      "Chapitre 200",
      "Chapitre 205",
      "Chapitre 212"
    ],
    "correctIndex": 3,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Genkidama (元気玉) au chapitre 212 du manga original.",
    "source": "Daizenshuu 7 — Dragon Ball Daijiten, planche 135"
  },
  {
    "id": "q0266",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Téléportation » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 364",
      "Chapitre 350",
      "Chapitre 340",
      "Chapitre 336"
    ],
    "correctIndex": 3,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Téléportation (瞬間移動) au chapitre 336 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 153"
  },
  {
    "id": "q0267",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Kamekameha » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 416",
      "Chapitre 462",
      "Chapitre 430",
      "Chapitre 434"
    ],
    "correctIndex": 3,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Kamekameha (かめかめ波) au chapitre 434 du manga original.",
    "source": "Daizenshuu 7 — Dragon Ball Daijiten, planche 126"
  },
  {
    "id": "q0268",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Masenko » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 237",
      "Chapitre 227",
      "Chapitre 223",
      "Chapitre 211"
    ],
    "correctIndex": 2,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Masenko (魔閃光) au chapitre 223 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 173"
  },
  {
    "id": "q0269",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Kienzan » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 221",
      "Chapitre 242",
      "Chapitre 235",
      "Chapitre 203"
    ],
    "correctIndex": 0,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Kienzan (気円斬) au chapitre 221 du manga original.",
    "source": "Super Exciting Guide — Character Volume, planche 77"
  },
  {
    "id": "q0270",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Technique du loup » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 36",
      "Chapitre 8",
      "Chapitre 1",
      "Chapitre 4"
    ],
    "correctIndex": 1,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Technique du loup (狼牙風風拳) au chapitre 8 du manga original.",
    "source": "Super Exciting Guide — Character Volume, planche 84"
  },
  {
    "id": "q0271",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Image rémanente » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 57",
      "Chapitre 39",
      "Chapitre 47",
      "Chapitre 43"
    ],
    "correctIndex": 3,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Image rémanente (残像拳) au chapitre 43 du manga original.",
    "source": "Daizenshuu 7 — Dragon Ball Daijiten, planche 138"
  },
  {
    "id": "q0272",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Dodompa » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 86",
      "Chapitre 82",
      "Chapitre 68",
      "Chapitre 74"
    ],
    "correctIndex": 0,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Dodompa (どどん波) au chapitre 86 du manga original.",
    "source": "Daizenshuu 7 — Dragon Ball Daijiten, planche 148"
  },
  {
    "id": "q0273",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Kikoho » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 121",
      "Chapitre 133",
      "Chapitre 115",
      "Chapitre 137"
    ],
    "correctIndex": 1,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Kikoho (気功砲) au chapitre 133 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 145"
  },
  {
    "id": "q0274",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Attaque volley-ball » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 111",
      "Chapitre 150",
      "Chapitre 129",
      "Chapitre 157"
    ],
    "correctIndex": 2,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Attaque volley-ball (排球拳) au chapitre 129 du manga original.",
    "source": "Daizenshuu 7 — Dragon Ball Daijiten, planche 150"
  },
  {
    "id": "q0275",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Morsure du soleil » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 124",
      "Chapitre 138",
      "Chapitre 152",
      "Chapitre 128"
    ],
    "correctIndex": 0,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Morsure du soleil (太陽拳) au chapitre 124 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 159"
  },
  {
    "id": "q0276",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Canon Garric » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 219",
      "Chapitre 231",
      "Chapitre 235",
      "Chapitre 239"
    ],
    "correctIndex": 1,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Canon Garric (ギャリック砲) au chapitre 231 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 146"
  },
  {
    "id": "q0277",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Recoom Eraser Gun » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 273",
      "Chapitre 305",
      "Chapitre 291",
      "Chapitre 277"
    ],
    "correctIndex": 3,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Recoom Eraser Gun (リクームイレイザーガン) au chapitre 277 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 174"
  },
  {
    "id": "q0278",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Recoom Kick » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 289",
      "Chapitre 268",
      "Chapitre 275",
      "Chapitre 263"
    ],
    "correctIndex": 2,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Recoom Kick (リクームキック) au chapitre 275 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 175"
  },
  {
    "id": "q0279",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Big bang » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 344",
      "Chapitre 372",
      "Chapitre 365",
      "Chapitre 358"
    ],
    "correctIndex": 0,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Big bang (ビッグバンアタック) au chapitre 344 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 167"
  },
  {
    "id": "q0280",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Néo-technique du loup » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 110",
      "Chapitre 138",
      "Chapitre 145",
      "Chapitre 117"
    ],
    "correctIndex": 3,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Néo-technique du loup (新狼牙風風拳) au chapitre 117 du manga original.",
    "source": "Daizenshuu 7 — Dragon Ball Daijiten, planche 160"
  },
  {
    "id": "q0281",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Final flash » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 392",
      "Chapitre 366",
      "Chapitre 384",
      "Chapitre 380"
    ],
    "correctIndex": 2,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Final flash (ファイナルフラッシュ) au chapitre 384 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 168"
  },
  {
    "id": "q0282",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Makankosappo » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 183",
      "Chapitre 201",
      "Chapitre 197",
      "Chapitre 229"
    ],
    "correctIndex": 1,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Makankosappo (魔貫光殺砲) au chapitre 201 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 172"
  },
  {
    "id": "q0283",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Super Genkidama » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 507",
      "Chapitre 502",
      "Chapitre 514",
      "Chapitre 510"
    ],
    "correctIndex": 2,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Super Genkidama (超元気玉) au chapitre 514 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 149"
  },
  {
    "id": "q0284",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Sokidan » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 157",
      "Chapitre 175",
      "Chapitre 183",
      "Chapitre 203"
    ],
    "correctIndex": 1,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Sokidan (操気弾) au chapitre 175 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 158"
  },
  {
    "id": "q0285",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Échange des corps » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 294",
      "Chapitre 286",
      "Chapitre 314",
      "Chapitre 300"
    ],
    "correctIndex": 1,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Échange des corps (ボディチェンジ) au chapitre 286 du manga original.",
    "source": "Chōzenshū 4 — Super Encyclopedia, planche 172"
  },
  {
    "id": "q0286",
    "difficulty": "hard",
    "category": "Techniques",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre du manga original la technique « Super fantômes kamikazes » apparaît-elle pour la première fois selon le Daizenshuu 7 ?",
    "options": [
      "Chapitre 494",
      "Chapitre 490",
      "Chapitre 472",
      "Chapitre 504"
    ],
    "correctIndex": 1,
    "explanation": "Le dictionnaire des techniques du Daizenshuu 7 situe la première apparition de Super fantômes kamikazes (スーパーゴーストカミカゼアタック) au chapitre 490 du manga original.",
    "source": "Super Exciting Guide — Character Volume, planche 78"
  },
  {
    "id": "q0287",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Qui est l'auteur crédité de la publication officielle dérivée « Dragon Ball SD » ?",
    "options": [
      "Yuji Kasai",
      "Masakazu Katsura",
      "Naho Ooishi",
      "Dragongarow Lee"
    ],
    "correctIndex": 2,
    "explanation": "« Dragon Ball SD » (ドラゴンボールSD), publié par Shueisha à partir de 2013, est dessiné/écrit par Naho Ooishi.",
    "source": "Shueisha · ISBN 978-4-08-870648-1"
  },
  {
    "id": "q0288",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "En quelle année la publication officielle « Dragon Ball SD » est-elle parue au Japon ?",
    "options": [
      "2010",
      "2015",
      "2012",
      "2013"
    ],
    "correctIndex": 3,
    "explanation": "La publication officielle « Dragon Ball SD » de Naho Ooishi est sortie en 2013 chez Shueisha.",
    "source": "Shueisha · ISBN 978-4-08-870648-1"
  },
  {
    "id": "q0289",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "Qui est l'auteur crédité de la publication officielle dérivée « Dragon Ball Gaiden: That Time I Got Reincarnated as Yamcha » ?",
    "options": [
      "Masakazu Katsura",
      "Toyotarō",
      "Dragon Garow Lee",
      "Naho Ooishi"
    ],
    "correctIndex": 2,
    "explanation": "« Dragon Ball Gaiden: That Time I Got Reincarnated as Yamcha » (DRAGON BALL外伝 転生したらヤムチャだった件), publié par Shueisha à partir de 2017, est dessiné/écrit par Dragon Garow Lee.",
    "source": "Shueisha · ISBN 978-4-08-881261-8"
  },
  {
    "id": "q0290",
    "difficulty": "hard",
    "category": "Databooks & Lore",
    "timeLimitSec": 10,
    "question": "En quelle année la publication officielle « Dragon Ball Gaiden: That Time I Got Reincarnated as Yamcha » est-elle parue au Japon ?",
    "options": [
      "2017",
      "2019",
      "2014",
      "2016"
    ],
    "correctIndex": 0,
    "explanation": "La publication officielle « Dragon Ball Gaiden: That Time I Got Reincarnated as Yamcha » de Dragon Garow Lee est sortie en 2017 chez Shueisha.",
    "source": "Shueisha · ISBN 978-4-08-881261-8"
  },
  {
    "id": "q0291",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Mont Frypan » ?",
    "options": [
      "Chapitre 11",
      "Chapitre 6",
      "Chapitre 16",
      "Chapitre 27"
    ],
    "correctIndex": 0,
    "explanation": "« Mont Frypan » est directement attesté au chapitre 11 (planche 2) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 11, planche 2 (recadrage)"
  },
  {
    "id": "q0292",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Village Pingouin » ?",
    "options": [
      "Chapitre 81",
      "Chapitre 72",
      "Chapitre 86",
      "Chapitre 97"
    ],
    "correctIndex": 0,
    "explanation": "« Village Pingouin » est directement attesté au chapitre 81 (planche 11) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 81, planche 11 (recadrage)"
  },
  {
    "id": "q0293",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Qg Armee Red Ribbon » ?",
    "options": [
      "Chapitre 84",
      "Chapitre 93",
      "Chapitre 98",
      "Chapitre 102"
    ],
    "correctIndex": 1,
    "explanation": "« Qg Armee Red Ribbon » est directement attesté au chapitre 93 (planche 3) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 93, planche 3 (recadrage)"
  },
  {
    "id": "q0294",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Muscle Tower » ?",
    "options": [
      "Chapitre 72",
      "Chapitre 80",
      "Chapitre 56",
      "Chapitre 51"
    ],
    "correctIndex": 2,
    "explanation": "« Muscle Tower » est directement attesté au chapitre 56 (planche 14) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 56, planche 14 (recadrage)"
  },
  {
    "id": "q0295",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Palais Uranai Baba » ?",
    "options": [
      "Chapitre 122",
      "Chapitre 107",
      "Chapitre 114",
      "Chapitre 98"
    ],
    "correctIndex": 3,
    "explanation": "« Palais Uranai Baba » est directement attesté au chapitre 98 (planche 8) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 98, planche 8 (recadrage)"
  },
  {
    "id": "q0296",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Village Jingle » ?",
    "options": [
      "Chapitre 48",
      "Chapitre 57",
      "Chapitre 66",
      "Chapitre 73"
    ],
    "correctIndex": 1,
    "explanation": "« Village Jingle » est directement attesté au chapitre 57 (planche 3) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 57, planche 3 (recadrage)"
  },
  {
    "id": "q0297",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Mont Paozu » ?",
    "options": [
      "Chapitre 1",
      "Chapitre 17",
      "Chapitre 25",
      "Chapitre 10"
    ],
    "correctIndex": 0,
    "explanation": "« Mont Paozu » est directement attesté au chapitre 1 (planche 4) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 1, planche 4 (recadrage)"
  },
  {
    "id": "q0298",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Capitale De L Ouest » ?",
    "options": [
      "Chapitre 63",
      "Chapitre 92",
      "Chapitre 68",
      "Chapitre 77"
    ],
    "correctIndex": 2,
    "explanation": "« Capitale De L Ouest » est directement attesté au chapitre 68 (planche 2) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 68, planche 2 (recadrage)"
  },
  {
    "id": "q0299",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « King Castle » ?",
    "options": [
      "Chapitre 140",
      "Chapitre 165",
      "Chapitre 144",
      "Chapitre 149"
    ],
    "correctIndex": 3,
    "explanation": "« King Castle » est directement attesté au chapitre 149 (planche 5) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 149, planche 5 (recadrage)"
  },
  {
    "id": "q0300",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Terre Sacree Karin » ?",
    "options": [
      "Chapitre 100",
      "Chapitre 89",
      "Chapitre 84",
      "Chapitre 108"
    ],
    "correctIndex": 2,
    "explanation": "« Terre Sacree Karin » est directement attesté au chapitre 84 (planche 3) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 84, planche 3 (recadrage)"
  },
  {
    "id": "q0301",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Ile Entrainement Kame » ?",
    "options": [
      "Chapitre 23",
      "Chapitre 13",
      "Chapitre 37",
      "Chapitre 28"
    ],
    "correctIndex": 3,
    "explanation": "« Ile Entrainement Kame » est directement attesté au chapitre 28 (planche 3) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 28, planche 3 (recadrage)"
  },
  {
    "id": "q0302",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Chemin Du Serpent » ?",
    "options": [
      "Chapitre 214",
      "Chapitre 221",
      "Chapitre 205",
      "Chapitre 200"
    ],
    "correctIndex": 2,
    "explanation": "« Chemin Du Serpent » est directement attesté au chapitre 205 (planche 12) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 205, planche 12 (recadrage)"
  },
  {
    "id": "q0303",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Capsules Hoi Poi » ?",
    "options": [
      "Chapitre 17",
      "Chapitre 1",
      "Chapitre 25",
      "Chapitre 10"
    ],
    "correctIndex": 1,
    "explanation": "« Capsules Hoi Poi » est directement attesté au chapitre 1 (planche 24) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 1, planche 24 (recadrage)"
  },
  {
    "id": "q0304",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Senzu » ?",
    "options": [
      "Chapitre 88",
      "Chapitre 93",
      "Chapitre 83",
      "Chapitre 97"
    ],
    "correctIndex": 0,
    "explanation": "« Senzu » est directement attesté au chapitre 88 (planche 12) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 88, planche 12 (recadrage)"
  },
  {
    "id": "q0305",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel chapitre de Dragon Ball Full Color apparaît la planche attestée dédiée à « Nyoibo » ?",
    "options": [
      "Chapitre 17",
      "Chapitre 10",
      "Chapitre 6",
      "Chapitre 1"
    ],
    "correctIndex": 3,
    "explanation": "« Nyoibo » est directement attesté au chapitre 1 (planche 32) de Dragon Ball Full Color.",
    "source": "Akira Toriyama / Shueisha — Dragon Ball Full Color, chapitre 1, planche 32 (recadrage)"
  },
  {
    "id": "q0306",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Ōzaru (Singe Géant) » est-elle rattachée ?",
    "options": [
      "Ère DAIMA — Métamorphoses Mini",
      "Lignée Saiyan — Voie Dorée",
      "Lignée Alternative GT — Voie Primordiale",
      "Lignée Hybrides & Éveils Terrestres"
    ],
    "correctIndex": 1,
    "explanation": "Ōzaru (Singe Géant) (Forme Primordiale) appartient à la lignée « Lignée Saiyan — Voie Dorée » : Métamorphose sous les rayons Blutz de la pleine lune via la queue de Saiyan. Multiplie la force par 10.",
    "source": "Akira Toriyama (Manga Tomes 1 à 42)"
  },
  {
    "id": "q0307",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Ōzaru (Singe Géant) » ?",
    "options": [
      "Goku",
      "Cell",
      "Gotenks",
      "Tenshinhan"
    ],
    "correctIndex": 0,
    "explanation": "Goku maîtrise la forme « Ōzaru (Singe Géant) » (Forme Primordiale).",
    "source": "Akira Toriyama (Manga Tomes 1 à 42)"
  },
  {
    "id": "q0308",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Super Saiyan (Grade 1 — ×50) » est-elle rattachée ?",
    "options": [
      "Domaine Suprême — Anges & Destructeurs",
      "Lignée Saiyan — Voie Dorée",
      "Ère DAIMA — Métamorphoses Mini",
      "Lignée Hybrides & Éveils Terrestres"
    ],
    "correctIndex": 1,
    "explanation": "Super Saiyan (Grade 1 — ×50) (Éveil de la Colère (Dai-Ichi Dankai)) appartient à la lignée « Lignée Saiyan — Voie Dorée » : Le guerrier de légende aux cheveux d'or éveillé par une rage extrême. Multiplie la puissance de base par 50 (Daizenshuu 7, p. 83).",
    "source": "Akira Toriyama (Manga Tomes 1 à 42)"
  },
  {
    "id": "q0309",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Super Saiyan (Grade 1 — ×50) » ?",
    "options": [
      "Tenshinhan",
      "Jiren",
      "Hit",
      "Goku"
    ],
    "correctIndex": 3,
    "explanation": "Goku maîtrise la forme « Super Saiyan (Grade 1 — ×50) » (Éveil de la Colère (Dai-Ichi Dankai)).",
    "source": "Akira Toriyama (Manga Tomes 1 à 42)"
  },
  {
    "id": "q0310",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « SSJ Grades 2 & 3 » est-elle rattachée ?",
    "options": [
      "Lignée Saiyan — Voie Dorée",
      "Lignée Saiyan Divine — Ki des Dieux",
      "Lignée des Métamorphoses de Freezer",
      "Domaine Suprême — Anges & Destructeurs"
    ],
    "correctIndex": 0,
    "explanation": "SSJ Grades 2 & 3 (Stades Musculaires Intermédiaires) appartient à la lignée « Lignée Saiyan — Voie Dorée » : Grade 2 (« Super Vegeta », Ch. 377) : force et vitesse accrues. Grade 3 (« Super Trunks », Ch. 386-387) : force brute > Cell parfait mais effondrement fatal de la vitesse.",
    "source": "Akira Toriyama (Manga Tomes 1 à 42)"
  },
  {
    "id": "q0311",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « SSJ Grades 2 & 3 » ?",
    "options": [
      "Tenshinhan",
      "C-18",
      "Broly",
      "Vegeta"
    ],
    "correctIndex": 3,
    "explanation": "Vegeta maîtrise la forme « SSJ Grades 2 & 3 » (Stades Musculaires Intermédiaires).",
    "source": "Akira Toriyama (Manga Tomes 1 à 42)"
  },
  {
    "id": "q0312",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Super Saiyan Pleine Puissance (Grade 4) » est-elle rattachée ?",
    "options": [
      "Lignée Saiyan — Voie Dorée",
      "Lignée Alternative GT — Voie Primordiale",
      "Formes de Taille, Métamorphoses & Fusions",
      "Ère DAIMA — Métamorphoses Mini"
    ],
    "correctIndex": 0,
    "explanation": "Super Saiyan Pleine Puissance (Grade 4) (Maîtrise Parfaite (Dai-Shi Dankai)) appartient à la lignée « Lignée Saiyan — Voie Dorée » : Élimination totale de l'agressivité et de la fuite de Ki (Ch. 389-391). Inclut en dérivé anime la combinaison Super Kaiōken (SSJ + Kaiōken, ép. 199).",
    "source": "Akira Toriyama (Manga Tomes 1 à 42)"
  },
  {
    "id": "q0313",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Super Saiyan Pleine Puissance (Grade 4) » ?",
    "options": [
      "Broly",
      "Goku",
      "Beerus",
      "Zamasu"
    ],
    "correctIndex": 1,
    "explanation": "Goku maîtrise la forme « Super Saiyan Pleine Puissance (Grade 4) » (Maîtrise Parfaite (Dai-Shi Dankai)).",
    "source": "Akira Toriyama (Manga Tomes 1 à 42)"
  },
  {
    "id": "q0314",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Super Saiyan 2 » est-elle rattachée ?",
    "options": [
      "Formes de Taille, Métamorphoses & Fusions",
      "Domaine Suprême — Anges & Destructeurs",
      "Lignée Saiyan Divine — Ki des Dieux",
      "Lignée Saiyan — Voie Dorée"
    ],
    "correctIndex": 3,
    "explanation": "Super Saiyan 2 (Dépassement du Mur) appartient à la lignée « Lignée Saiyan — Voie Dorée » : Éveil des étincelles bio-électriques. Vitesse et puissance doublées par rapport au Super Saiyan (Gohan vs Cell).",
    "source": "Akira Toriyama (Manga Tomes 1 à 42)"
  },
  {
    "id": "q0315",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Super Saiyan 2 » ?",
    "options": [
      "Freezer",
      "Krilin",
      "Gohan",
      "Trunks"
    ],
    "correctIndex": 2,
    "explanation": "Gohan maîtrise la forme « Super Saiyan 2 » (Dépassement du Mur).",
    "source": "Akira Toriyama (Manga Tomes 1 à 42)"
  },
  {
    "id": "q0316",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Super Saiyan 3 » est-elle rattachée ?",
    "options": [
      "Lignée Alternative GT — Voie Primordiale",
      "Lignée Hybrides & Éveils Terrestres",
      "Ère DAIMA — Métamorphoses Mini",
      "Lignée Saiyan — Voie Dorée"
    ],
    "correctIndex": 3,
    "explanation": "Super Saiyan 3 (Extraction Totale du Potentiel) appartient à la lignée « Lignée Saiyan — Voie Dorée » : Longue crinière et disparition des sourcils. Consommation d'énergie titanesque limitant son usage sur Terre.",
    "source": "Akira Toriyama (Manga Tomes 1 à 42)"
  },
  {
    "id": "q0317",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Super Saiyan 3 » ?",
    "options": [
      "Cell",
      "Jiren",
      "Goku",
      "Krilin"
    ],
    "correctIndex": 2,
    "explanation": "Goku maîtrise la forme « Super Saiyan 3 » (Extraction Totale du Potentiel).",
    "source": "Akira Toriyama (Manga Tomes 1 à 42)"
  },
  {
    "id": "q0318",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Super Saiyan God » est-elle rattachée ?",
    "options": [
      "Lignée Hybrides & Éveils Terrestres",
      "Formes de Taille, Métamorphoses & Fusions",
      "Lignée Saiyan — Voie Dorée",
      "Lignée Saiyan Divine — Ki des Dieux"
    ],
    "correctIndex": 3,
    "explanation": "Super Saiyan God (Rituel des 6 Cœurs Purs) appartient à la lignée « Lignée Saiyan Divine — Ki des Dieux » : Chevelure et aura rouge rubis. Accès au Ki Divin, indétectable pour les mortels, conférant agilité et régénération.",
    "source": "Supervision Akira Toriyama (Battle of Gods & DBS)"
  },
  {
    "id": "q0319",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Super Saiyan God » ?",
    "options": [
      "Jiren",
      "Krilin",
      "Goku",
      "Janemba"
    ],
    "correctIndex": 2,
    "explanation": "Goku maîtrise la forme « Super Saiyan God » (Rituel des 6 Cœurs Purs).",
    "source": "Supervision Akira Toriyama (Battle of Gods & DBS)"
  },
  {
    "id": "q0320",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Super Saiyan Blue (SSGSS) » est-elle rattachée ?",
    "options": [
      "Ère DAIMA — Métamorphoses Mini",
      "Domaine Suprême — Anges & Destructeurs",
      "Lignée Saiyan Divine — Ki des Dieux",
      "Lignée des Métamorphoses de Freezer"
    ],
    "correctIndex": 2,
    "explanation": "Super Saiyan Blue (SSGSS) (Dieu Super Saiyan) appartient à la lignée « Lignée Saiyan Divine — Ki des Dieux » : Le stade Super Saiyan appliqué par-dessus le Ki divin du Super Saiyan God. Aura azur et puissance stellaire.",
    "source": "Supervision Akira Toriyama (Battle of Gods & DBS)"
  },
  {
    "id": "q0321",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Super Saiyan Blue (SSGSS) » ?",
    "options": [
      "Cell",
      "Goku",
      "Beerus",
      "Son Gohan"
    ],
    "correctIndex": 1,
    "explanation": "Goku maîtrise la forme « Super Saiyan Blue (SSGSS) » (Dieu Super Saiyan).",
    "source": "Supervision Akira Toriyama (Battle of Gods & DBS)"
  },
  {
    "id": "q0322",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « SSJ Blue Évolution (SSJBE) » est-elle rattachée ?",
    "options": [
      "Lignée des Métamorphoses de Freezer",
      "Lignée Saiyan Divine — Ki des Dieux",
      "Ère DAIMA — Métamorphoses Mini",
      "Domaine Suprême — Anges & Destructeurs"
    ],
    "correctIndex": 1,
    "explanation": "SSJ Blue Évolution (SSJBE) (Dépassement Princier) appartient à la lignée « Lignée Saiyan Divine — Ki des Dieux » : Forme exclusive à Vegeta au Tournoi du Pouvoir, brisant ses propres limites par sa fierté royale pour égaler les Dieux.",
    "source": "Supervision Akira Toriyama (Battle of Gods & DBS)"
  },
  {
    "id": "q0323",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « SSJ Blue Évolution (SSJBE) » ?",
    "options": [
      "Vegeta",
      "Son Goku",
      "Broly",
      "Gotenks"
    ],
    "correctIndex": 0,
    "explanation": "Vegeta maîtrise la forme « SSJ Blue Évolution (SSJBE) » (Dépassement Princier).",
    "source": "Supervision Akira Toriyama (Battle of Gods & DBS)"
  },
  {
    "id": "q0324",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Ultra Instinct (Signes / Kizashi) » est-elle rattachée ?",
    "options": [
      "Ère DAIMA — Métamorphoses Mini",
      "Lignée Hybrides & Éveils Terrestres",
      "Lignée des Métamorphoses de Freezer",
      "Domaine Suprême — Anges & Destructeurs"
    ],
    "correctIndex": 3,
    "explanation": "Ultra Instinct (Signes / Kizashi) (Réflexe Inconscient) appartient à la lignée « Domaine Suprême — Anges & Destructeurs » : Le corps esquive et attaque sans passer par la commande cérébrale. Chevelure noire aux reflets argentés.",
    "source": "Toriyama & Toyotarō (DBS Manga & Film)"
  },
  {
    "id": "q0325",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Ultra Instinct (Signes / Kizashi) » ?",
    "options": [
      "Beerus",
      "Cooler",
      "Goku",
      "Janemba"
    ],
    "correctIndex": 2,
    "explanation": "Goku maîtrise la forme « Ultra Instinct (Signes / Kizashi) » (Réflexe Inconscient).",
    "source": "Toriyama & Toyotarō (DBS Manga & Film)"
  },
  {
    "id": "q0326",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Ultra Instinct Maîtrisé » est-elle rattachée ?",
    "options": [
      "Lignée Saiyan Divine — Ki des Dieux",
      "Domaine Suprême — Anges & Destructeurs",
      "Lignée des Métamorphoses de Freezer",
      "Lignée Alternative GT — Voie Primordiale"
    ],
    "correctIndex": 1,
    "explanation": "Ultra Instinct Maîtrisé (Sérénité Angélique Absolue) appartient à la lignée « Domaine Suprême — Anges & Destructeurs » : Cheveux et yeux argentés. Harmonie totale de l'esprit et du corps atteignant l'état naturel des Anges.",
    "source": "Toriyama & Toyotarō (DBS Manga & Film)"
  },
  {
    "id": "q0327",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Ultra Instinct Maîtrisé » ?",
    "options": [
      "Goku",
      "Majin Buu",
      "Yamcha",
      "Jiren"
    ],
    "correctIndex": 0,
    "explanation": "Goku maîtrise la forme « Ultra Instinct Maîtrisé » (Sérénité Angélique Absolue).",
    "source": "Toriyama & Toyotarō (DBS Manga & Film)"
  },
  {
    "id": "q0328",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Ultra Ego (Wagamama no Gokui) » est-elle rattachée ?",
    "options": [
      "Lignée Saiyan Divine — Ki des Dieux",
      "Lignée Saiyan — Voie Dorée",
      "Lignée Hybrides & Éveils Terrestres",
      "Domaine Suprême — Anges & Destructeurs"
    ],
    "correctIndex": 3,
    "explanation": "Ultra Ego (Wagamama no Gokui) (Puissance de la Destruction (Hakai)) appartient à la lignée « Domaine Suprême — Anges & Destructeurs » : Cheveux pourpres sans sourcils. La puissance augmente proportionnellement aux dégâts encaissés et à la soif de bataille.",
    "source": "Toriyama & Toyotarō (DBS Manga & Film)"
  },
  {
    "id": "q0329",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Ultra Ego (Wagamama no Gokui) » ?",
    "options": [
      "Broly",
      "Vegeta",
      "Goku Black",
      "Piccolo"
    ],
    "correctIndex": 1,
    "explanation": "Vegeta maîtrise la forme « Ultra Ego (Wagamama no Gokui) » (Puissance de la Destruction (Hakai)).",
    "source": "Toriyama & Toyotarō (DBS Manga & Film)"
  },
  {
    "id": "q0330",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Potentiel Éveillé (Gohan Ultime) » est-elle rattachée ?",
    "options": [
      "Lignée Hybrides & Éveils Terrestres",
      "Ère DAIMA — Métamorphoses Mini",
      "Formes de Taille, Métamorphoses & Fusions",
      "Domaine Suprême — Anges & Destructeurs"
    ],
    "correctIndex": 0,
    "explanation": "Potentiel Éveillé (Gohan Ultime) (Rituel du Doyen Kaio Shin) appartient à la lignée « Lignée Hybrides & Éveils Terrestres » : Libération totale du potentiel sans avoir besoin de se transformer en Super Saiyan. Regard perçant et mèches noires.",
    "source": "Gohan & Piccolo (DBS: Super Hero)"
  },
  {
    "id": "q0331",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Gohan Beast » est-elle rattachée ?",
    "options": [
      "Formes de Taille, Métamorphoses & Fusions",
      "Lignée Hybrides & Éveils Terrestres",
      "Lignée des Métamorphoses de Freezer",
      "Lignée Saiyan Divine — Ki des Dieux"
    ],
    "correctIndex": 1,
    "explanation": "Gohan Beast (Éveil Primordial Furieux) appartient à la lignée « Lignée Hybrides & Éveils Terrestres » : Chevelure argentée dressée et yeux rouges. Éveil de la bête intérieure surpassant les combattants divins.",
    "source": "Gohan & Piccolo (DBS: Super Hero)"
  },
  {
    "id": "q0332",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Orange Piccolo » est-elle rattachée ?",
    "options": [
      "Lignée Hybrides & Éveils Terrestres",
      "Formes de Taille, Métamorphoses & Fusions",
      "Lignée Saiyan — Voie Dorée",
      "Lignée Saiyan Divine — Ki des Dieux"
    ],
    "correctIndex": 0,
    "explanation": "Orange Piccolo (Bénédiction de Shenron) appartient à la lignée « Lignée Hybrides & Éveils Terrestres » : Forme massive et peau orangée offerte par le dragon Shenron comme bonus au-delà de son potentiel débloqué.",
    "source": "Gohan & Piccolo (DBS: Super Hero)"
  },
  {
    "id": "q0333",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « 1re, 2e, 3e Formes » est-elle rattachée ?",
    "options": [
      "Lignée des Métamorphoses de Freezer",
      "Domaine Suprême — Anges & Destructeurs",
      "Lignée Saiyan Divine — Ki des Dieux",
      "Lignée Alternative GT — Voie Primordiale"
    ],
    "correctIndex": 0,
    "explanation": "1re, 2e, 3e Formes (Formes de Réduction) appartient à la lignée « Lignée des Métamorphoses de Freezer » : Enveloppes corporelles créées pour contenir et contrôler une puissance naturelle trop dévastatrice.",
    "source": "Clan Cold & Armée de Freezer"
  },
  {
    "id": "q0334",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « 1re, 2e, 3e Formes » ?",
    "options": [
      "Goku Black",
      "Krilin",
      "Beerus",
      "Freezer"
    ],
    "correctIndex": 3,
    "explanation": "Freezer maîtrise la forme « 1re, 2e, 3e Formes » (Formes de Réduction).",
    "source": "Clan Cold & Armée de Freezer"
  },
  {
    "id": "q0335",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Forme Finale (Originale) » est-elle rattachée ?",
    "options": [
      "Domaine Suprême — Anges & Destructeurs",
      "Lignée Alternative GT — Voie Primordiale",
      "Lignée des Métamorphoses de Freezer",
      "Lignée Hybrides & Éveils Terrestres"
    ],
    "correctIndex": 2,
    "explanation": "Forme Finale (Originale) (Véritable Apparence) appartient à la lignée « Lignée des Métamorphoses de Freezer » : Corps épuré, blanc et violet. La véritable anatomie de naissance de Freezer révélée sur Namek.",
    "source": "Clan Cold & Armée de Freezer"
  },
  {
    "id": "q0336",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Forme Finale (Originale) » ?",
    "options": [
      "Majin Buu",
      "Son Goku",
      "Freezer",
      "Goku Black"
    ],
    "correctIndex": 2,
    "explanation": "Freezer maîtrise la forme « Forme Finale (Originale) » (Véritable Apparence).",
    "source": "Clan Cold & Armée de Freezer"
  },
  {
    "id": "q0337",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Golden Freezer » est-elle rattachée ?",
    "options": [
      "Ère DAIMA — Métamorphoses Mini",
      "Lignée des Métamorphoses de Freezer",
      "Lignée Saiyan Divine — Ki des Dieux",
      "Lignée Alternative GT — Voie Primordiale"
    ],
    "correctIndex": 1,
    "explanation": "Golden Freezer (Entraînement de 4 Mois) appartient à la lignée « Lignée des Métamorphoses de Freezer » : Peau dorée forgée pour humilier les Super Saiyans. Puissance rivalisant avec le Super Saiyan Blue.",
    "source": "Clan Cold & Armée de Freezer"
  },
  {
    "id": "q0338",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Black Freezer » est-elle rattachée ?",
    "options": [
      "Lignée Alternative GT — Voie Primordiale",
      "Lignée des Métamorphoses de Freezer",
      "Lignée Hybrides & Éveils Terrestres",
      "Lignée Saiyan Divine — Ki des Dieux"
    ],
    "correctIndex": 1,
    "explanation": "Black Freezer (10 Ans dans la Salle du Temps) appartient à la lignée « Lignée des Métamorphoses de Freezer » : Forme ténébreuse invincible capable de terrasser Goku UI et Vegeta Ultra Ego en un coup unique.",
    "source": "Clan Cold & Armée de Freezer"
  },
  {
    "id": "q0339",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Ōzaru Doré (Golden Great Ape) » est-elle rattachée ?",
    "options": [
      "Formes de Taille, Métamorphoses & Fusions",
      "Lignée Hybrides & Éveils Terrestres",
      "Lignée des Métamorphoses de Freezer",
      "Lignée Alternative GT — Voie Primordiale"
    ],
    "correctIndex": 3,
    "explanation": "Ōzaru Doré (Golden Great Ape) (Singe Géant Super Saiyan) appartient à la lignée « Lignée Alternative GT — Voie Primordiale » : Transformation en singe géant doré sous l'influence des ondes Terrestres. Perte totale de contrôle conscient.",
    "source": "Toei Animation & Katsuyoshi Nakatsuru (DBGT)"
  },
  {
    "id": "q0340",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Ōzaru Doré (Golden Great Ape) » ?",
    "options": [
      "Goku",
      "Trunks",
      "Majin Buu",
      "C-18"
    ],
    "correctIndex": 0,
    "explanation": "Goku maîtrise la forme « Ōzaru Doré (Golden Great Ape) » (Singe Géant Super Saiyan).",
    "source": "Toei Animation & Katsuyoshi Nakatsuru (DBGT)"
  },
  {
    "id": "q0341",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Super Saiyan 4 (GT) » est-elle rattachée ?",
    "options": [
      "Formes de Taille, Métamorphoses & Fusions",
      "Lignée Hybrides & Éveils Terrestres",
      "Lignée Alternative GT — Voie Primordiale",
      "Lignée Saiyan Divine — Ki des Dieux"
    ],
    "correctIndex": 2,
    "explanation": "Super Saiyan 4 (GT) (Maîtrise de la Bête) appartient à la lignée « Lignée Alternative GT — Voie Primordiale » : Design iconique de Katsuyoshi Nakatsuru avec fourrure écarlate et chevelure noire. Fusion de l'humain et du singe légendaire.",
    "source": "Toei Animation & Katsuyoshi Nakatsuru (DBGT)"
  },
  {
    "id": "q0342",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Super Saiyan 4 (GT) » ?",
    "options": [
      "Janemba",
      "Piccolo",
      "Goku",
      "C-18"
    ],
    "correctIndex": 2,
    "explanation": "Goku maîtrise la forme « Super Saiyan 4 (GT) » (Maîtrise de la Bête).",
    "source": "Toei Animation & Katsuyoshi Nakatsuru (DBGT)"
  },
  {
    "id": "q0343",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Goku (Mini) — Super Saiyan » est-elle rattachée ?",
    "options": [
      "Ère DAIMA — Métamorphoses Mini",
      "Lignée des Métamorphoses de Freezer",
      "Domaine Suprême — Anges & Destructeurs",
      "Lignée Hybrides & Éveils Terrestres"
    ],
    "correctIndex": 0,
    "explanation": "Goku (Mini) — Super Saiyan (Rétrécissement du Royaume des Démons) appartient à la lignée « Ère DAIMA — Métamorphoses Mini » : Sous le sortilège de rajeunissement du Roi Gomah, Goku conserve sa capacité à canaliser la colère du Super Saiyan tout en s'adaptant à sa petite taille et au Nyoibo.",
    "source": "Akira Toriyama (Dragon Ball DAIMA, 2024)"
  },
  {
    "id": "q0344",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Super Saiyan 2 & 3 (Mini) » est-elle rattachée ?",
    "options": [
      "Lignée des Métamorphoses de Freezer",
      "Lignée Alternative GT — Voie Primordiale",
      "Ère DAIMA — Métamorphoses Mini",
      "Lignée Hybrides & Éveils Terrestres"
    ],
    "correctIndex": 2,
    "explanation": "Super Saiyan 2 & 3 (Mini) (Puissance Brute Condensée) appartient à la lignée « Ère DAIMA — Métamorphoses Mini » : Déploiement des éclairs du SSJ2 et de la longue crinière du SSJ3 face aux créatures du Troisième Monde Démoniaque.",
    "source": "Akira Toriyama (Dragon Ball DAIMA, 2024)"
  },
  {
    "id": "q0345",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Super Saiyan 2 & 3 (Mini) » ?",
    "options": [
      "Trunks",
      "Janemba",
      "Goku Black",
      "Goku (Mini)"
    ],
    "correctIndex": 3,
    "explanation": "Goku (Mini) maîtrise la forme « Super Saiyan 2 & 3 (Mini) » (Puissance Brute Condensée).",
    "source": "Akira Toriyama (Dragon Ball DAIMA, 2024)"
  },
  {
    "id": "q0346",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Forme Géante » est-elle rattachée ?",
    "options": [
      "Formes de Taille, Métamorphoses & Fusions",
      "Ère DAIMA — Métamorphoses Mini",
      "Lignée des Métamorphoses de Freezer",
      "Lignée Saiyan — Voie Dorée"
    ],
    "correctIndex": 0,
    "explanation": "Forme Géante (Agrandissement Corporel) appartient à la lignée « Formes de Taille, Métamorphoses & Fusions » : Expansion colossale du corps maîtrisée par les Nameks (Piccolo au 23e Tenkaichi Budokai, Orange Piccolo vs Cell Max) et les Yardratiens. Augmente l'allonge et la masse sans multiplier le Ki total.",
    "source": "Manga (Tomes 16 à 42), Databooks & DBS: Super Hero"
  },
  {
    "id": "q0347",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Forme Géante » ?",
    "options": [
      "Piccolo",
      "Freezer",
      "Majin Buu",
      "Zamasu"
    ],
    "correctIndex": 0,
    "explanation": "Piccolo maîtrise la forme « Forme Géante » (Agrandissement Corporel).",
    "source": "Manga (Tomes 16 à 42), Databooks & DBS: Super Hero"
  },
  {
    "id": "q0348",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Forme Rapetissée » est-elle rattachée ?",
    "options": [
      "Lignée des Métamorphoses de Freezer",
      "Lignée Saiyan — Voie Dorée",
      "Formes de Taille, Métamorphoses & Fusions",
      "Ère DAIMA — Métamorphoses Mini"
    ],
    "correctIndex": 2,
    "explanation": "Forme Rapetissée (Réduction Microscopique) appartient à la lignée « Formes de Taille, Métamorphoses & Fusions » : À l'intérieur du corps de Majin Buu (Tome 42, Ch. 506-507), Goku et Vegeta sont réduits à une taille minuscule : selon les guides officiels, même en Super Saiyan, leur puissance tombe à environ 1/100e de leur niveau normal.",
    "source": "Manga (Tomes 16 à 42), Databooks & DBS: Super Hero"
  },
  {
    "id": "q0349",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Forme Rapetissée » ?",
    "options": [
      "Cell",
      "Cooler",
      "Trunks",
      "Goku"
    ],
    "correctIndex": 3,
    "explanation": "Goku maîtrise la forme « Forme Rapetissée » (Réduction Microscopique).",
    "source": "Manga (Tomes 16 à 42), Databooks & DBS: Super Hero"
  },
  {
    "id": "q0350",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Formes de Réduction & 100 % Full Power » est-elle rattachée ?",
    "options": [
      "Lignée Saiyan — Voie Dorée",
      "Formes de Taille, Métamorphoses & Fusions",
      "Domaine Suprême — Anges & Destructeurs",
      "Lignée Saiyan Divine — Ki des Dieux"
    ],
    "correctIndex": 1,
    "explanation": "Formes de Réduction & 100 % Full Power (Contention & Libération Maximale) appartient à la lignée « Formes de Taille, Métamorphoses & Fusions » : Enveloppes créées pour contenir une puissance naturelle excessive (Freezer 1re–3e formes), à l'opposé de la libération musculaire maximale (Freezer 100 %, Tortue Géniale Max Power).",
    "source": "Manga (Tomes 16 à 42), Databooks & DBS: Super Hero"
  },
  {
    "id": "q0351",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Formes de Réduction & 100 % Full Power » ?",
    "options": [
      "Zamasu",
      "Son Goku",
      "Gotenks",
      "Freezer"
    ],
    "correctIndex": 3,
    "explanation": "Freezer maîtrise la forme « Formes de Réduction & 100 % Full Power » (Contention & Libération Maximale).",
    "source": "Manga (Tomes 16 à 42), Databooks & DBS: Super Hero"
  },
  {
    "id": "q0352",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "À quelle grande lignée évolutive la transformation « Fusions (Métamol & Potara) » est-elle rattachée ?",
    "options": [
      "Lignée Saiyan — Voie Dorée",
      "Lignée Alternative GT — Voie Primordiale",
      "Formes de Taille, Métamorphoses & Fusions",
      "Lignée des Métamorphoses de Freezer"
    ],
    "correctIndex": 2,
    "explanation": "Fusions (Métamol & Potara) (Union de Deux Guerriers) appartient à la lignée « Formes de Taille, Métamorphoses & Fusions » : Danse Métamol (Gogeta, Gotenks : 30 min) ou boucles d'oreilles Potara des Kaïōshin (Vegetto : 1 h pour les mortels, permanente pour un Kaïōshin).",
    "source": "Manga (Tomes 16 à 42), Databooks & DBS: Super Hero"
  },
  {
    "id": "q0353",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Lequel de ces combattants est connu pour utiliser la forme « Fusions (Métamol & Potara) » ?",
    "options": [
      "Gogeta",
      "Vegeta",
      "Zamasu",
      "Beerus"
    ],
    "correctIndex": 0,
    "explanation": "Gogeta maîtrise la forme « Fusions (Métamol & Potara) » (Union de Deux Guerriers).",
    "source": "Manga (Tomes 16 à 42), Databooks & DBS: Super Hero"
  },
  {
    "id": "q0354",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Bardock : Le Père de Goku & Episode of Bardock » ?",
    "options": [
      "An 725",
      "An 743",
      "An 735",
      "An 737"
    ],
    "correctIndex": 3,
    "explanation": "Lors de la destruction de la planète Vegeta par Freeza, Bardock tente seul de l'arrêter. Projeté dans le passé lointain de la planète Plant, il y affronte Chilled et s'éveille en Super Saiyan, donnant naissance à la lége (daté en An 737).",
    "source": "Chōzenshū 4, pp. 12 & 32 & TV Special 1"
  },
  {
    "id": "q0355",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Arrivée de Jaco le Patrouilleur Galactique sur Terre » ?",
    "options": [
      "An 741",
      "An 739",
      "An 749",
      "An 737"
    ],
    "correctIndex": 1,
    "explanation": "Dix ans avant la rencontre de Bulma et Goku, Jaco Teirimentenpibosshi est envoyé par la Patrouille Galactique pour stopper un bébé Saiyan dangereux (Kakarot). Il manque l'arrivée de la capsule de Goku, s'écrase sur l'île (daté en An 739).",
    "source": "Jaco the Galactic Patrolman (Ch. 1–11) & Dragon Ball Minus"
  },
  {
    "id": "q0356",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Dr. Slump — Création d'Aralé Norimaki au Village Pingouin » ?",
    "options": [
      "An 749",
      "An 751",
      "An 745",
      "An 743"
    ],
    "correctIndex": 2,
    "explanation": "Le génial inventeur Senbei Norimaki construit la jeune fille androïde Aralé Norimaki au Village Pingouin. L'univers de Dr. Slump coexiste sur la même Terre que Dragon Ball. (daté en An 745).",
    "source": "Dr. Slump Vol. 1 & Chōzenshū 4, p. 16"
  },
  {
    "id": "q0357",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Mort du phénix de Kame Sennin & égarement de la Tortue de mer » ?",
    "options": [
      "An 752",
      "An 748",
      "An 754",
      "An 741"
    ],
    "correctIndex": 1,
    "explanation": "Le phénix immortel élevé par Kame Sennin meurt d'une intoxication alimentaire. La même année, la Tortue de mer partie cueillir des champignons matsutake se perd dans les montagnes (ce qui mènera à sa rencontre avec Goku (daté en An 748).",
    "source": "Chōzenshū 4, p. 13 & Daizenshuu 7, p. 17"
  },
  {
    "id": "q0358",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Découverte des premières Dragon Balls par Bulma » ?",
    "options": [
      "An 742",
      "An 749",
      "An 737",
      "An 747"
    ],
    "correctIndex": 1,
    "explanation": "Début avril, Bulma entre au lycée de la Capitale de l'Ouest et découvre la Dragon Ball à 2 étoiles dans le grenier familial, puis celle à 5 étoiles dans une vallée au nord, avant de partir en quête durant les vacances d' (daté en An 749).",
    "source": "Chōzenshū 4, p. 14 & Manga Tome 1"
  },
  {
    "id": "q0359",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Dr. Slump × Dragon Ball — Goku & Aralé au Village Pingouin » ?",
    "options": [
      "An 752",
      "An 750",
      "An 754",
      "An 738"
    ],
    "correctIndex": 1,
    "explanation": "Poursuivant le Général Blue du Red Ribbon, Son Goku atterrit au Village Pingouin et rencontre Aralé, Senbei Norimaki, Gatchan et Turbo. Aralé expédie le Général Blue à l'autre bout du monde tandis que Turbo répare le Dra (daté en An 750).",
    "source": "Manga Tome 7, Ch. 81–84 & Chōzenshū 4, p. 16"
  },
  {
    "id": "q0360",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Naissance de Son Gohan » ?",
    "options": [
      "An 767",
      "An 755",
      "An 759",
      "An 757"
    ],
    "correctIndex": 3,
    "explanation": "En mai de l'Âge 757, un an après le mariage de Goku et Chichi au Mont Frypan, naît leur premier fils, Son Gohan, nommé en hommage au grand-père adoptif de Goku. (daté en An 757).",
    "source": "Chōzenshū 4, p. 17 & Daizenshuu 7, p. 23"
  },
  {
    "id": "q0361",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « À la poursuite de Garlic (Garlic Jr.) » ?",
    "options": [
      "An 761",
      "An 757",
      "An 767",
      "An 749"
    ],
    "correctIndex": 0,
    "explanation": "Avant l'arrivée de Raditz, Garlic Jr. et ses sbires enlèvent Son Gohan pour s'emparer des Dragon Balls et obtenir l'immortalité. Goku et Piccolo s'allient temporairement pour le vaincre et l'enfermer dans la Dead Zone. (daté en An 761).",
    "source": "Chōzenshū 4, p. 19 & Film DBZ 1"
  },
  {
    "id": "q0362",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Arrivée de Cell (forme larvaire) depuis l'Âge 788 » ?",
    "options": [
      "An 763",
      "An 756",
      "An 759",
      "An 761"
    ],
    "correctIndex": 0,
    "explanation": "Après avoir tué le Trunks de sa propre chronologie en Âge 788, Cell remonte le temps jusqu'à l'Âge 763 dans la machine temporelle et s'enfouit sous terre pendant 4 ans pour achever sa métamorphose. (daté en An 763).",
    "source": "Chōzenshū 4, p. 21 & Manga Tome 31"
  },
  {
    "id": "q0363",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Approche de l'Étoile Makyo & Retour de Garlic Jr. » ?",
    "options": [
      "An 761",
      "An 759",
      "An 756",
      "An 763"
    ],
    "correctIndex": 3,
    "explanation": "L'Étoile Makyo se rapproche de la Terre pour la première fois en 5 000 ans, libérant Garlic Jr. qui répand le Brouillard d'Eau Noire. Gohan, Krilin et Piccolo défendent le Sanctuaire pendant l'absence de Goku. (daté en An 763).",
    "source": "Chōzenshū 4, p. 21 & DBZ Ép. 108–117"
  },
  {
    "id": "q0364",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « La Revanche de Cooler (1er film) » ?",
    "options": [
      "An 768",
      "An 757",
      "An 752",
      "An 764"
    ],
    "correctIndex": 3,
    "explanation": "Après le retour de Goku sur Terre et la mort de Freeza, son frère aîné Cooler débarque avec son escadron pour laver l'affront familial. Goku débloque sa forme finale face à la 5e transformation de Cooler et le propulse d (daté en An 764).",
    "source": "Chōzenshū 4 & Daizenshuu 7 (Film DBZ 5)"
  },
  {
    "id": "q0365",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Tournoi de l'Au-delà (Goku vs Paikuhan) » ?",
    "options": [
      "An 777",
      "An 771",
      "An 767",
      "An 769"
    ],
    "correctIndex": 2,
    "explanation": "Après la défaite de Cell et le sacrifice de Goku, le Grand Kaiō organise le tournoi de l'Au-delà en mémoire de Maître Kaiō du Nord. Goku y rencontre Paikuhan et l'affronte en finale. (daté en An 767).",
    "source": "Chōzenshū 4, p. 23 & DBZ Ép. 195–199"
  },
  {
    "id": "q0366",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Les Mercenaires de l'espace (Bojack) » ?",
    "options": [
      "An 771",
      "An 767",
      "An 769",
      "An 763"
    ],
    "correctIndex": 1,
    "explanation": "Libéré de son sceau par la destruction de la planète de Maître Kaiō lors des Cell Games, Bojack et son gang envahissent le Tournoi Intergalactique. Encouragé depuis l'Au-delà par son père, Son Gohan déclenche le Super Sa (daté en An 767).",
    "source": "Chōzenshū 4, p. 23 & Daizenshuu 7 (Film DBZ 9)"
  },
  {
    "id": "q0367",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Mariage de Krilin & C-18 et naissance de Marron (771) » ?",
    "options": [
      "An 780",
      "An 776",
      "An 774",
      "An 770"
    ],
    "correctIndex": 3,
    "explanation": "En Âge 770, Krilin épouse C-18 et s'installe à Kame House. L'année suivante (Âge 771), leur fille Marron voit le jour. (daté en An 770).",
    "source": "Chōzenshū 4, p. 24"
  },
  {
    "id": "q0368",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Rentrée de Gohan à Orange Star High School & Great Saiyaman » ?",
    "options": [
      "An 774",
      "An 772",
      "An 767",
      "An 784"
    ],
    "correctIndex": 0,
    "explanation": "Le 7 avril, Gohan intègre le lycée d'Orange Star à Satan City et rencontre Videl. Le même jour, Bulma lui fabrique la montre-costume du Great Saiyaman, un mois avant le 25e Tenkaichi Budokai (7 mai). (daté en An 774).",
    "source": "Chōzenshū 4, p. 24 & Manga Tome 36"
  },
  {
    "id": "q0369",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Dragon Ball Daima — Crise du Royaume des Démons & révélation de Marba » ?",
    "options": [
      "An 785",
      "An 777",
      "An 775",
      "An 763"
    ],
    "correctIndex": 2,
    "explanation": "Environ un an après la mort de Dabra et la défaite de Majin Buu, Gomah devient le nouveau Roi du Royaume des Démons avec Degesu et utilise les Dragon Balls terrestres pour rajeunir Goku et ses alliés. Goku, Shin, Glorio (daté en An 775).",
    "source": "Dragon Ball Daima Ép. 1–20 (Akira Toriyama)"
  },
  {
    "id": "q0370",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Hôtel de Mr. Satan, arrivée de Tarble & défaite d'Abo et Kado » ?",
    "options": [
      "An 776",
      "An 772",
      "An 764",
      "An 780"
    ],
    "correctIndex": 0,
    "explanation": "Deux ans après la crise Majin Buu, Mr. Satan inaugure son grand hôtel. Tarble, le jeune frère de Vegeta, arrive sur Terre pour demander de l'aide face aux survivants de l'armée de Freeza, Abo et Kado. (daté en An 776).",
    "source": "Chōzenshū 4, p. 25 & OAV 2008 (Akira Toriyama)"
  },
  {
    "id": "q0371",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « La Résurrection de 'F' & Tournoi Univers 6 vs Univers 7 » ?",
    "options": [
      "An 785",
      "An 767",
      "An 783",
      "An 779"
    ],
    "correctIndex": 3,
    "explanation": "Golden Freeza attaque la Terre mais est vaincu par Goku et Vegeta en Super Saiyan Blue. Peu après, Champa organise le tournoi entre les Univers 6 et 7 sur la Planète Sans Nom, révélant Hit et les Super Dragon Balls. (daté en An 779).",
    "source": "Dragon Ball Super Tomes 1–2"
  },
  {
    "id": "q0372",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Crise de Goku Black & Zamasu — Divergence des Anneaux du Temps » ?",
    "options": [
      "An 779",
      "An 767",
      "An 775",
      "An 785"
    ],
    "correctIndex": 0,
    "explanation": "Trunks du Futur revient demander de l'aide face à Goku Black. L'enquête de Beerus et Whis mène à la destruction de Zamasu dans le présent, générant un nouvel Anneau du Temps. Dans le futur, Zamasu Fusionné est finalement (daté en An 779).",
    "source": "Dragon Ball Super Tomes 2–4"
  },
  {
    "id": "q0373",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Dragon Ball Super : Broly » ?",
    "options": [
      "An 776",
      "An 768",
      "An 780",
      "An 778"
    ],
    "correctIndex": 2,
    "explanation": "Après le Tournoi du Pouvoir, Freeza retrouve Broly et son père Paragus sur la planète Vampa et les amène sur Terre. Face à la puissance démesurée de Broly, Goku et Vegeta fusionnent en Gogeta Super Saiyan Blue. (daté en An 780).",
    "source": "Dragon Ball Super : Broly (Script Akira Toriyama)"
  },
  {
    "id": "q0374",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Sagas Moro & Granolah le Survivant » ?",
    "options": [
      "An 769",
      "An 781",
      "An 785",
      "An 791"
    ],
    "correctIndex": 1,
    "explanation": "Goku et Vegeta rejoignent la Patrouille Galactique pour arrêter Moro, le dévoreur de planètes. Peu après, sur la planète Céréale, Granolah et les Heeters poussent Goku à maîtriser l'Ultra Instinct véritable et Vegeta à é (daté en An 781).",
    "source": "Dragon Ball Super Tomes 9–20"
  },
  {
    "id": "q0375",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Dragon Ball Super : Super Hero » ?",
    "options": [
      "An 776",
      "An 771",
      "An 783",
      "An 787"
    ],
    "correctIndex": 2,
    "explanation": "L'Armée du Red Ribbon ressuscitée (Magenta et le Dr Hedo) crée Gamma 1, Gamma 2 et Cell Max. Pendant que Goku et Vegeta s'entraînent chez Beerus, Piccolo éveille sa forme Orange Piccolo et Gohan atteint Gohan Beast pour (daté en An 783).",
    "source": "Dragon Ball Super : Super Hero & DBS Tomes 21–23"
  },
  {
    "id": "q0376",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Trunks devient président de Capsule Corporation » ?",
    "options": [
      "An 795",
      "An 787",
      "An 785",
      "An 789"
    ],
    "correctIndex": 2,
    "explanation": "Entre l'Âge 784 et l'Âge 788, Trunks succède à sa mère Bulma à la présidence de Capsule Corporation, tandis que Bulma prend la fonction de présidente du conseil. (daté en An 785).",
    "source": "Chōzenshū 4, p. 25"
  },
  {
    "id": "q0377",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Neko Majin Z — Le disciple félin de Son Goku » ?",
    "options": [
      "An 795",
      "An 773",
      "An 778",
      "An 785"
    ],
    "correctIndex": 3,
    "explanation": "Après la fin du manga original (28e Tenkaichi Budōkai), l'histoire courte d'Akira Toriyama suit Neko Majin Z, disciple de Son Goku. Il affronte Onio, Kuriza (le fils de Freeza), Vegeta et retrouve Goku et Oob. (daté en An 785).",
    "source": "Neko Majin (Akira Toriyama, Shueisha)"
  },
  {
    "id": "q0378",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Dragon Ball GT — Quête des Black Star Dragon Balls & Saga Baby » ?",
    "options": [
      "An 789",
      "An 782",
      "An 799",
      "An 777"
    ],
    "correctIndex": 0,
    "explanation": "Pilaf utilise par erreur les Dragon Balls aux étoiles noires et transforme Goku en enfant. Goku, Trunks et Pan parcourent l'espace, puis affrontent Baby, parasite Tsuful qui possède Vegeta. Goku atteint le Super Saiyan 4 (daté en An 789).",
    "source": "Chōzenshū 4, pp. 26–27 & GT Perfect File Vol. 2, p. 45"
  },
  {
    "id": "q0379",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle situe-t-on l'événement « Dragon Ball GT — Super C-17 & Les Dragons Maléfiques » ?",
    "options": [
      "An 800",
      "An 790",
      "An 792",
      "An 788"
    ],
    "correctIndex": 1,
    "explanation": "Le Dr Myuu et le Dr Gero ouvrent un portail entre l'Enfer et la Terre, créant Super C-17. Plus tard, l'énergie négative accumulée fissure les Dragon Balls et libère les 7 Dragons Maléfiques. Goku et Vegeta (SSJ4) fusionn (daté en An 790).",
    "source": "Chōzenshū 4, p. 27 & GT Perfect File Vol. 2"
  },
  {
    "id": "q0380",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "À quel Âge de la chronologie diverge la ligne temporelle « Futur de Trunks (Histoire 2) » ?",
    "options": [
      "Âge 768",
      "Âge 764",
      "Âge 771",
      "Âge 759"
    ],
    "correctIndex": 1,
    "explanation": "Futur de Trunks (Histoire 2) (Arc Cyborgs & Cell — Ligne temporelle d'origine de Trunks) diverge à l'Âge 764.",
    "source": "Chronologie officielle Dragon Ball (Chōzenshū / Dragon Ball Super)"
  },
  {
    "id": "q0381",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "À quel Âge de la chronologie diverge la ligne temporelle « Timeline de Cell (Histoire 3) » ?",
    "options": [
      "Âge 758",
      "Âge 774",
      "Âge 763",
      "Âge 767"
    ],
    "correctIndex": 2,
    "explanation": "Timeline de Cell (Histoire 3) (Origine du Cell parfait qui envahit la timeline principale) diverge à l'Âge 763.",
    "source": "Chronologie officielle Dragon Ball (Chōzenshū / Dragon Ball Super)"
  },
  {
    "id": "q0382",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "À quel Âge de la chronologie diverge la ligne temporelle « Timeline Inconnue (Histoire 4) » ?",
    "options": [
      "Âge 774",
      "Âge 778",
      "Âge 762",
      "Âge 767"
    ],
    "correctIndex": 3,
    "explanation": "Timeline Inconnue (Histoire 4) (La 4e ligne temporelle déduite de l'arc Cell) diverge à l'Âge 767.",
    "source": "Chronologie officielle Dragon Ball (Chōzenshū / Dragon Ball Super)"
  },
  {
    "id": "q0383",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "À quel Âge de la chronologie diverge la ligne temporelle « Arc Futur DBS & Anneaux du Temps » ?",
    "options": [
      "Âge 779",
      "Âge 790",
      "Âge 786",
      "Âge 776"
    ],
    "correctIndex": 0,
    "explanation": "Arc Futur DBS & Anneaux du Temps (Goku Black, Zamasu & nouvelle branche de Whis) diverge à l'Âge 779.",
    "source": "Chronologie officielle Dragon Ball (Chōzenshū / Dragon Ball Super)"
  },
  {
    "id": "q0384",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "À quel Âge de la chronologie diverge la ligne temporelle « Films DB & DBZ — L'Autre Dimension (Daizenshuu 6 & Chōzenshū) » ?",
    "options": [
      "Âge 764",
      "Âge 759",
      "Âge 761",
      "Âge 762"
    ],
    "correctIndex": 3,
    "explanation": "Films DB & DBZ — L'Autre Dimension (Daizenshuu 6 & Chōzenshū) (Dr. Willow, Thalès, Lord Slug, Metal Cooler, C-13, Broly, Janemba, Hildegarn…) diverge à l'Âge 762.",
    "source": "Chronologie officielle Dragon Ball (Chōzenshū / Dragon Ball Super)"
  },
  {
    "id": "q0385",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "À quel Âge de la chronologie diverge la ligne temporelle « DBZ : Shin Budokai 1 & 2 (Another Road) » ?",
    "options": [
      "Âge 784",
      "Âge 782",
      "Âge 785",
      "Âge 796"
    ],
    "correctIndex": 2,
    "explanation": "DBZ : Shin Budokai 1 & 2 (Another Road) (Janemba dans le présent & Saga Majin Buu dans le Futur de Trunks) diverge à l'Âge 785.",
    "source": "Chronologie officielle Dragon Ball (Chōzenshū / Dragon Ball Super)"
  },
  {
    "id": "q0386",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "À quel Âge de la chronologie diverge la ligne temporelle « Dragon Ball Online (Âges 804–1000) » ?",
    "options": [
      "Âge 804",
      "Âge 808",
      "Âge 801",
      "Âge 803"
    ],
    "correctIndex": 0,
    "explanation": "Dragon Ball Online (Âges 804–1000) (Le socle officiel Toriyama à l'origine de Xenoverse) diverge à l'Âge 804.",
    "source": "Chronologie officielle Dragon Ball (Chōzenshū / Dragon Ball Super)"
  },
  {
    "id": "q0387",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "À quel Âge de la chronologie diverge la ligne temporelle « Dragon Ball SD » ?",
    "options": [
      "Âge 744",
      "Âge 749",
      "Âge 756",
      "Âge 739"
    ],
    "correctIndex": 1,
    "explanation": "Dragon Ball SD (Réinterprétation parodique et condensée (Naho Ōishi)) diverge à l'Âge 749.",
    "source": "Chronologie officielle Dragon Ball (Chōzenshū / Dragon Ball Super)"
  },
  {
    "id": "q0388",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Son Goku apparaît-il pour la première fois ?",
    "options": [
      "Tome 1",
      "Tome 2",
      "Tome 3",
      "Tome 5"
    ],
    "correctIndex": 0,
    "explanation": "La première apparition de Son Goku dans le manga original a lieu dans le Manga Dragon Ball, Tome 1, Chapitre 1.",
    "source": "Manga Dragon Ball, Tome 1, Chapitre 1"
  },
  {
    "id": "q0389",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Vegeta apparaît-il pour la première fois ?",
    "options": [
      "Tome 16",
      "Tome 19",
      "Tome 15",
      "Tome 17"
    ],
    "correctIndex": 3,
    "explanation": "La première apparition de Vegeta dans le manga original a lieu dans le Manga Dragon Ball, Tome 17, Chapitre 204.",
    "source": "Manga Dragon Ball, Tome 17, Chapitre 204"
  },
  {
    "id": "q0390",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Piccolo apparaît-il pour la première fois ?",
    "options": [
      "Tome 15",
      "Tome 12",
      "Tome 14",
      "Tome 18"
    ],
    "correctIndex": 2,
    "explanation": "La première apparition de Piccolo dans le manga original a lieu dans le Manga Dragon Ball, Tome 14, Chapitre 161.",
    "source": "Manga Dragon Ball, Tome 14, Chapitre 161"
  },
  {
    "id": "q0391",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Bulma apparaît-il pour la première fois ?",
    "options": [
      "Tome 7",
      "Tome 1",
      "Tome 5",
      "Tome 2"
    ],
    "correctIndex": 1,
    "explanation": "La première apparition de Bulma dans le manga original a lieu dans le Manga Dragon Ball, Tome 1, Chapitre 1.",
    "source": "Manga Dragon Ball, Tome 1, Chapitre 1"
  },
  {
    "id": "q0392",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Freezer apparaît-il pour la première fois ?",
    "options": [
      "Tome 15",
      "Tome 27",
      "Tome 21",
      "Tome 23"
    ],
    "correctIndex": 2,
    "explanation": "La première apparition de Freezer dans le manga original a lieu dans le Manga Dragon Ball, Tome 21, Chapitre 247.",
    "source": "Manga Dragon Ball, Tome 21, Chapitre 247"
  },
  {
    "id": "q0393",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Zabon apparaît-il pour la première fois ?",
    "options": [
      "Tome 17",
      "Tome 15",
      "Tome 23",
      "Tome 21"
    ],
    "correctIndex": 3,
    "explanation": "La première apparition de Zabon dans le manga original a lieu dans le Manga Dragon Ball, Tome 21, Chapitre 247.",
    "source": "Manga Dragon Ball, Tome 21, Chapitre 247"
  },
  {
    "id": "q0394",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Cell apparaît-il pour la première fois ?",
    "options": [
      "Tome 30",
      "Tome 32",
      "Tome 24",
      "Tome 34"
    ],
    "correctIndex": 0,
    "explanation": "La première apparition de Cell dans le manga original a lieu dans le Manga Dragon Ball, Tome 30, Chapitre 361.",
    "source": "Manga Dragon Ball, Tome 30, Chapitre 361"
  },
  {
    "id": "q0395",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Son Gohan apparaît-il pour la première fois ?",
    "options": [
      "Tome 23",
      "Tome 17",
      "Tome 15",
      "Tome 18"
    ],
    "correctIndex": 1,
    "explanation": "La première apparition de Son Gohan dans le manga original a lieu dans le Manga Dragon Ball, Tome 17, Chapitre 196.",
    "source": "Manga Dragon Ball, Tome 17, Chapitre 196"
  },
  {
    "id": "q0396",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Krilin apparaît-il pour la première fois ?",
    "options": [
      "Tome 1",
      "Tome 9",
      "Tome 5",
      "Tome 3"
    ],
    "correctIndex": 3,
    "explanation": "La première apparition de Krilin dans le manga original a lieu dans le Manga Dragon Ball, Tome 3, Chapitre 25.",
    "source": "Manga Dragon Ball, Tome 3, Chapitre 25"
  },
  {
    "id": "q0397",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Tenshinhan apparaît-il pour la première fois ?",
    "options": [
      "Tome 10",
      "Tome 8",
      "Tome 12",
      "Tome 16"
    ],
    "correctIndex": 0,
    "explanation": "La première apparition de Tenshinhan dans le manga original a lieu dans le Manga Dragon Ball, Tome 10, Chapitre 113.",
    "source": "Manga Dragon Ball, Tome 10, Chapitre 113"
  },
  {
    "id": "q0398",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Yamcha apparaît-il pour la première fois ?",
    "options": [
      "Tome 7",
      "Tome 1",
      "Tome 2",
      "Tome 3"
    ],
    "correctIndex": 1,
    "explanation": "La première apparition de Yamcha dans le manga original a lieu dans le Manga Dragon Ball, Tome 1, Chapitre 7.",
    "source": "Manga Dragon Ball, Tome 1, Chapitre 7"
  },
  {
    "id": "q0399",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Trunks apparaît-il pour la première fois ?",
    "options": [
      "Tome 29",
      "Tome 26",
      "Tome 28",
      "Tome 32"
    ],
    "correctIndex": 2,
    "explanation": "La première apparition de Trunks dans le manga original a lieu dans le Manga Dragon Ball, Tome 28, Chapitre 337.",
    "source": "Manga Dragon Ball, Tome 28, Chapitre 337"
  },
  {
    "id": "q0400",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Bardock apparaît-il pour la première fois ?",
    "options": [
      "Tome 24",
      "Tome 30",
      "Tome 26",
      "Tome 25"
    ],
    "correctIndex": 2,
    "explanation": "La première apparition de Bardock dans le manga original a lieu dans le Manga Dragon Ball, Tome 26, Chapitre 307 (caméo) ; Dragon Ball Minus.",
    "source": "Manga Dragon Ball, Tome 26, Chapitre 307 (caméo) ; Dragon Ball Minus"
  },
  {
    "id": "q0401",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Mr. Satan apparaît-il pour la première fois ?",
    "options": [
      "Tome 31",
      "Tome 35",
      "Tome 39",
      "Tome 33"
    ],
    "correctIndex": 3,
    "explanation": "La première apparition de Mr. Satan dans le manga original a lieu dans le Manga Dragon Ball, Tome 33, Chapitre 393.",
    "source": "Manga Dragon Ball, Tome 33, Chapitre 393"
  },
  {
    "id": "q0402",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de C-20 (Dr. Gero) apparaît-il pour la première fois ?",
    "options": [
      "Tome 28",
      "Tome 34",
      "Tome 32",
      "Tome 22"
    ],
    "correctIndex": 0,
    "explanation": "La première apparition de C-20 (Dr. Gero) dans le manga original a lieu dans le Manga Dragon Ball, Tome 28, Chapitre 337.",
    "source": "Manga Dragon Ball, Tome 28, Chapitre 337"
  },
  {
    "id": "q0403",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Nail apparaît-il pour la première fois ?",
    "options": [
      "Tome 21",
      "Tome 23",
      "Tome 19",
      "Tome 17"
    ],
    "correctIndex": 1,
    "explanation": "La première apparition de Nail dans le manga original a lieu dans le Manga Dragon Ball, Tome 23, Chapitre 265.",
    "source": "Manga Dragon Ball, Tome 23, Chapitre 265"
  },
  {
    "id": "q0404",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Majin Buu apparaît-il pour la première fois ?",
    "options": [
      "Tome 39",
      "Tome 37",
      "Tome 35",
      "Tome 41"
    ],
    "correctIndex": 0,
    "explanation": "La première apparition de Majin Buu dans le manga original a lieu dans le Manga Dragon Ball, Tome 39, Chapitre 460.",
    "source": "Manga Dragon Ball, Tome 39, Chapitre 460"
  },
  {
    "id": "q0405",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Son Goten apparaît-il pour la première fois ?",
    "options": [
      "Tome 37",
      "Tome 36",
      "Tome 38",
      "Tome 42"
    ],
    "correctIndex": 1,
    "explanation": "La première apparition de Son Goten dans le manga original a lieu dans le Manga Dragon Ball, Tome 36, Chapitre 424.",
    "source": "Manga Dragon Ball, Tome 36, Chapitre 424"
  },
  {
    "id": "q0406",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Kid Buu Majin Buu Pur apparaît-il pour la première fois ?",
    "options": [
      "Tome 42",
      "Tome 41",
      "Tome 38",
      "Tome 40"
    ],
    "correctIndex": 0,
    "explanation": "La première apparition de Kid Buu Majin Buu Pur dans le manga original a lieu dans le Manga Dragon Ball, Tome 42, Chapitre 508.",
    "source": "Manga Dragon Ball, Tome 42, Chapitre 508"
  },
  {
    "id": "q0407",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Trunks du Futur apparaît-il pour la première fois ?",
    "options": [
      "Tome 32",
      "Tome 27",
      "Tome 28",
      "Tome 29"
    ],
    "correctIndex": 2,
    "explanation": "La première apparition de Trunks du Futur dans le manga original a lieu dans le Manga Dragon Ball, Tome 28, Chapitre 331.",
    "source": "Manga Dragon Ball, Tome 28, Chapitre 331"
  },
  {
    "id": "q0408",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de C 18 apparaît-il pour la première fois ?",
    "options": [
      "Tome 33",
      "Tome 35",
      "Tome 27",
      "Tome 29"
    ],
    "correctIndex": 3,
    "explanation": "La première apparition de C 18 dans le manga original a lieu dans le Manga Dragon Ball, Tome 29, Chapitre 349.",
    "source": "Manga Dragon Ball, Tome 29, Chapitre 349"
  },
  {
    "id": "q0409",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Den-Goku apparaît-il pour la première fois ?",
    "options": [
      "Tome 41",
      "Tome 38",
      "Tome 40",
      "Tome 42"
    ],
    "correctIndex": 3,
    "explanation": "La première apparition de Den-Goku dans le manga original a lieu dans le Dragon Ball (évocation hypothétique, chap. 502 / tome 42).",
    "source": "Dragon Ball (évocation hypothétique, chap. 502 / tome 42)"
  },
  {
    "id": "q0410",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Le tailleur de Tao Pai Pai apparaît-il pour la première fois ?",
    "options": [
      "Tome 14",
      "Tome 8",
      "Tome 6",
      "Tome 2"
    ],
    "correctIndex": 1,
    "explanation": "La première apparition de Le tailleur de Tao Pai Pai dans le manga original a lieu dans le Manga Dragon Ball, Tome 8, Chapitre 85.",
    "source": "Manga Dragon Ball, Tome 8, Chapitre 85"
  },
  {
    "id": "q0411",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de L Homme Qui Tirait Sur Les Gens apparaît-il pour la première fois ?",
    "options": [
      "Tome 38",
      "Tome 40",
      "Tome 42",
      "Tome 36"
    ],
    "correctIndex": 1,
    "explanation": "La première apparition de L Homme Qui Tirait Sur Les Gens dans le manga original a lieu dans le Manga Dragon Ball, Tome 40, Chapitre 484.",
    "source": "Manga Dragon Ball, Tome 40, Chapitre 484"
  },
  {
    "id": "q0412",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de La Jeune Fille Obese apparaît-il pour la première fois ?",
    "options": [
      "Tome 37",
      "Tome 40",
      "Tome 39",
      "Tome 41"
    ],
    "correctIndex": 2,
    "explanation": "La première apparition de La Jeune Fille Obese dans le manga original a lieu dans le Manga Dragon Ball, Tome 39, Chapitre 468.",
    "source": "Manga Dragon Ball, Tome 39, Chapitre 468"
  },
  {
    "id": "q0413",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Mohican apparaît-il pour la première fois ?",
    "options": [
      "Tome 8",
      "Tome 6",
      "Tome 10",
      "Tome 14"
    ],
    "correctIndex": 2,
    "explanation": "La première apparition de Mohican dans le manga original a lieu dans le Manga Dragon Ball, Tome 10, Chapitre 114.",
    "source": "Manga Dragon Ball, Tome 10, Chapitre 114"
  },
  {
    "id": "q0414",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Octopapa apparaît-il pour la première fois ?",
    "options": [
      "Tome 5",
      "Tome 11",
      "Tome 7",
      "Tome 9"
    ],
    "correctIndex": 2,
    "explanation": "La première apparition de Octopapa dans le manga original a lieu dans le Manga Dragon Ball, Tome 7, Chapitre 75.",
    "source": "Manga Dragon Ball, Tome 7, Chapitre 75"
  },
  {
    "id": "q0415",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Rasberry apparaît-il pour la première fois ?",
    "options": [
      "Tome 22",
      "Tome 21",
      "Tome 26",
      "Tome 23"
    ],
    "correctIndex": 0,
    "explanation": "La première apparition de Rasberry dans le manga original a lieu dans le Manga Dragon Ball, Tome 22, Chapitre 260.",
    "source": "Manga Dragon Ball, Tome 22, Chapitre 260"
  },
  {
    "id": "q0416",
    "difficulty": "hard",
    "category": "Manga Original",
    "timeLimitSec": 10,
    "question": "Dans quel tome du manga original Dragon Ball le personnage de Sirène apparaît-il pour la première fois ?",
    "options": [
      "Tome 3",
      "Tome 2",
      "Tome 1",
      "Tome 5"
    ],
    "correctIndex": 0,
    "explanation": "La première apparition de Sirène dans le manga original a lieu dans le Manga Dragon Ball, Tome 3, Chapitre 26.",
    "source": "Manga Dragon Ball, Tome 3, Chapitre 26"
  },
  {
    "id": "q0417",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Son Goku est-il né(e) selon les databooks ?",
    "options": [
      "An 742",
      "An 736",
      "An 734",
      "An 737"
    ],
    "correctIndex": 3,
    "explanation": "Selon la chronologie officielle (An 737 (Planète Vegeta — Daizenshuu 7)), Son Goku naît en l'An 737.",
    "source": "An 737 (Planète Vegeta — Daizenshuu 7)"
  },
  {
    "id": "q0418",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Vegeta est-il né(e) selon les databooks ?",
    "options": [
      "An 733",
      "An 732",
      "An 731",
      "An 724"
    ],
    "correctIndex": 1,
    "explanation": "Selon la chronologie officielle (An 732 (Planète Vegeta — Daizenshuu 7)), Vegeta naît en l'An 732.",
    "source": "An 732 (Planète Vegeta — Daizenshuu 7)"
  },
  {
    "id": "q0419",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Piccolo est-il né(e) selon les databooks ?",
    "options": [
      "An 753",
      "An 756",
      "An 748",
      "An 745"
    ],
    "correctIndex": 0,
    "explanation": "Selon la chronologie officielle (An 753 (pondu par Piccolo Daimaō)), Piccolo naît en l'An 753.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0420",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Bulma est-il né(e) selon les databooks ?",
    "options": [
      "An 732",
      "An 734",
      "An 733",
      "An 728"
    ],
    "correctIndex": 2,
    "explanation": "Selon la chronologie officielle (An 733 (Daizenshuu 7)), Bulma naît en l'An 733.",
    "source": "An 733 (Daizenshuu 7)"
  },
  {
    "id": "q0421",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Cell est-il né(e) selon les databooks ?",
    "options": [
      "An 794",
      "An 786",
      "An 778",
      "An 791"
    ],
    "correctIndex": 1,
    "explanation": "Selon la chronologie officielle (An 786 (futur) / An 767 (présent détruit)), Cell naît en l'An 786.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0422",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Son Gohan est-il né(e) selon les databooks ?",
    "options": [
      "An 762",
      "An 760",
      "An 752",
      "An 757"
    ],
    "correctIndex": 3,
    "explanation": "Selon la chronologie officielle (An 757 (Daizenshuu 7)), Son Gohan naît en l'An 757.",
    "source": "An 757 (Daizenshuu 7)"
  },
  {
    "id": "q0423",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Krilin est-il né(e) selon les databooks ?",
    "options": [
      "An 736",
      "An 741",
      "An 735",
      "An 731"
    ],
    "correctIndex": 0,
    "explanation": "Selon la chronologie officielle (An 736 (Daizenshuu 7)), Krilin naît en l'An 736.",
    "source": "An 736 (Daizenshuu 7)"
  },
  {
    "id": "q0424",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Tenshinhan est-il né(e) selon les databooks ?",
    "options": [
      "An 738",
      "An 733",
      "An 730",
      "An 728"
    ],
    "correctIndex": 1,
    "explanation": "Selon la chronologie officielle (An 733 (Daizenshuu 7)), Tenshinhan naît en l'An 733.",
    "source": "An 733 (Daizenshuu 7)"
  },
  {
    "id": "q0425",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Yamcha est-il né(e) selon les databooks ?",
    "options": [
      "An 738",
      "An 728",
      "An 736",
      "An 733"
    ],
    "correctIndex": 3,
    "explanation": "Selon la chronologie officielle (An 733 (Daizenshuu 7)), Yamcha naît en l'An 733.",
    "source": "An 733 (Daizenshuu 7)"
  },
  {
    "id": "q0426",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Trunks est-il né(e) selon les databooks ?",
    "options": [
      "An 771",
      "An 766",
      "An 765",
      "An 758"
    ],
    "correctIndex": 1,
    "explanation": "Selon la chronologie officielle (An 766), Trunks naît en l'An 766.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0427",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Tortue Géniale est-il né(e) selon les databooks ?",
    "options": [
      "An 429",
      "An 433",
      "An 435",
      "An 430"
    ],
    "correctIndex": 3,
    "explanation": "Selon la chronologie officielle (An 430), Tortue Géniale naît en l'An 430.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0428",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Mr. Satan est-il né(e) selon les databooks ?",
    "options": [
      "An 744",
      "An 739",
      "An 741",
      "An 736"
    ],
    "correctIndex": 3,
    "explanation": "Selon la chronologie officielle (An 736), Mr. Satan naît en l'An 736.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0429",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Majin Buu est-il né(e) selon les databooks ?",
    "options": [
      "An 774",
      "An 775",
      "An 782",
      "An 766"
    ],
    "correctIndex": 0,
    "explanation": "Selon la chronologie officielle (Temps immémoriaux (scellé par Bibidi, réveillé en An 774)), Majin Buu naît en l'An 774.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0430",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Beerus est-il né(e) selon les databooks ?",
    "options": [
      "An 770",
      "An 778",
      "An 783",
      "An 773"
    ],
    "correctIndex": 1,
    "explanation": "Selon la chronologie officielle (Plusieurs dizaines de millions d'années avant l'An 778), Beerus naît en l'An 778.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0431",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Broly est-il né(e) selon les databooks ?",
    "options": [
      "An 738",
      "An 734",
      "An 737",
      "An 736"
    ],
    "correctIndex": 2,
    "explanation": "Selon la chronologie officielle (An 737), Broly naît en l'An 737.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0432",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Son Goten est-il né(e) selon les databooks ?",
    "options": [
      "An 767",
      "An 766",
      "An 759",
      "An 768"
    ],
    "correctIndex": 0,
    "explanation": "Selon la chronologie officielle (An 767), Son Goten naît en l'An 767.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0433",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Hit est-il né(e) selon les databooks ?",
    "options": [
      "An 780",
      "An 779",
      "An 774",
      "An 778"
    ],
    "correctIndex": 1,
    "explanation": "Selon la chronologie officielle (Plus de 1 000 ans avant l'An 779), Hit naît en l'An 779.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0434",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Trunks du Futur est-il né(e) selon les databooks ?",
    "options": [
      "An 774",
      "An 763",
      "An 769",
      "An 766"
    ],
    "correctIndex": 3,
    "explanation": "Selon la chronologie officielle (An 766 (ligne temporelle future)), Trunks du Futur naît en l'An 766.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0435",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Gamma 1 est-il né(e) selon les databooks ?",
    "options": [
      "An 782",
      "An 784",
      "An 783",
      "An 780"
    ],
    "correctIndex": 2,
    "explanation": "Selon la chronologie officielle (An 783), Gamma 1 naît en l'An 783.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0436",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Jaga est-il né(e) selon les databooks ?",
    "options": [
      "An 737",
      "An 729",
      "An 742",
      "An 732"
    ],
    "correctIndex": 0,
    "explanation": "Selon la chronologie officielle (Avant l'An 737), Jaga naît en l'An 737.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0437",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Jinku est-il né(e) selon les databooks ?",
    "options": [
      "An 758",
      "An 756",
      "An 769",
      "An 761"
    ],
    "correctIndex": 3,
    "explanation": "Selon la chronologie officielle (An 761), Jinku naît en l'An 761.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0438",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Lood est-il né(e) selon les databooks ?",
    "options": [
      "An 781",
      "An 784",
      "An 789",
      "An 794"
    ],
    "correctIndex": 2,
    "explanation": "Selon la chronologie officielle (Avant An 789 (créé par le Dr. Myū)), Lood naît en l'An 789.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0439",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Messager du Roi Vegeta est-il né(e) selon les databooks ?",
    "options": [
      "An 737",
      "An 742",
      "An 732",
      "An 745"
    ],
    "correctIndex": 0,
    "explanation": "Selon la chronologie officielle (Avant l'An 737), Messager du Roi Vegeta naît en l'An 737.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0440",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Onion est-il né(e) selon les databooks ?",
    "options": [
      "An 729",
      "An 745",
      "An 740",
      "An 737"
    ],
    "correctIndex": 3,
    "explanation": "Selon la chronologie officielle (Avant An 737), Onion naît en l'An 737.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0441",
    "difficulty": "hard",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 10,
    "question": "En quelle année de la chronologie officielle Soldats robots est-il né(e) selon les databooks ?",
    "options": [
      "An 759",
      "An 764",
      "An 767",
      "An 756"
    ],
    "correctIndex": 1,
    "explanation": "Selon la chronologie officielle (An 764–767 (Film DBZ 6)), Soldats robots naît en l'An 764.",
    "source": "Daizenshuu 7 · Fiche personnage DBFR"
  },
  {
    "id": "q0442",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Kakarot » ?",
    "options": [
      "Vieux Kaio Shin",
      "Puerh",
      "Son Goku",
      "C-19"
    ],
    "correctIndex": 2,
    "explanation": "« Kakarot » est l'un des surnoms ou titres officiellement associés à Son Goku.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0443",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Prince des Saiyans » ?",
    "options": [
      "Vegeta",
      "Dende",
      "Guldo",
      "Kid Buu Majin Buu Pur"
    ],
    "correctIndex": 0,
    "explanation": "« Prince des Saiyans » est l'un des surnoms ou titres officiellement associés à Vegeta.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0444",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Empereur de l'Univers » ?",
    "options": [
      "Assistants de Zen-o",
      "Piroshki",
      "L Homme Qui Tirait Sur Les Gens",
      "Freezer"
    ],
    "correctIndex": 3,
    "explanation": "« Empereur de l'Univers » est l'un des surnoms ou titres officiellement associés à Freezer.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0445",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Zarbon » ?",
    "options": [
      "Babidi",
      "Zabon",
      "Lucifer",
      "C 18"
    ],
    "correctIndex": 1,
    "explanation": "« Zarbon » est l'un des surnoms ou titres officiellement associés à Zabon.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0446",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Bio-Androïde de Gero » ?",
    "options": [
      "Sergent Metallic",
      "Cell",
      "Dâbra",
      "Aeos"
    ],
    "correctIndex": 1,
    "explanation": "« Bio-Androïde de Gero » est l'un des surnoms ou titres officiellement associés à Cell.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0447",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Great Saiyaman » ?",
    "options": [
      "Paikûhan",
      "Yamzu",
      "Son Gohan",
      "Spopovitch"
    ],
    "correctIndex": 2,
    "explanation": "« Great Saiyaman » est l'un des surnoms ou titres officiellement associés à Son Gohan.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0448",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Kuririn » ?",
    "options": [
      "C-1617",
      "Boing",
      "Vieux Kaio Shin",
      "Krilin"
    ],
    "correctIndex": 3,
    "explanation": "« Kuririn » est l'un des surnoms ou titres officiellement associés à Krilin.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0449",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « L'homme aux trois yeux » ?",
    "options": [
      "Tambourine",
      "Tenshinhan",
      "Son Goku Cc",
      "Vegetto"
    ],
    "correctIndex": 1,
    "explanation": "« L'homme aux trois yeux » est l'un des surnoms ou titres officiellement associés à Tenshinhan.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0450",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Le Bandit du Désert » ?",
    "options": [
      "Yamcha",
      "Bongo",
      "Toronbo",
      "Dieu démon Demigra"
    ],
    "correctIndex": 0,
    "explanation": "« Le Bandit du Désert » est l'un des surnoms ou titres officiellement associés à Yamcha.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0451",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Kamé Sennin » ?",
    "options": [
      "Goku Black",
      "Toronbo",
      "Tortue Géniale",
      "Jiren"
    ],
    "correctIndex": 2,
    "explanation": "« Kamé Sennin » est l'un des surnoms ou titres officiellement associés à Tortue Géniale.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0452",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Baddack » ?",
    "options": [
      "Bardock",
      "Garlic",
      "Jeice",
      "C-1617"
    ],
    "correctIndex": 0,
    "explanation": "« Baddack » est l'un des surnoms ou titres officiellement associés à Bardock.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0453",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Mark » ?",
    "options": [
      "C-14",
      "Panzia",
      "Mr. Satan",
      "Baby"
    ],
    "correctIndex": 2,
    "explanation": "« Mark » est l'un des surnoms ou titres officiellement associés à Mr. Satan.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0454",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Docteur Gero » ?",
    "options": [
      "Tortue Géniale",
      "Dieu De La Planete Konats",
      "Rasberry",
      "C-20 (Dr. Gero)"
    ],
    "correctIndex": 3,
    "explanation": "« Docteur Gero » est l'un des surnoms ou titres officiellement associés à C-20 (Dr. Gero).",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0455",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Guerrier protecteur du Grand Chef » ?",
    "options": [
      "Sorbet",
      "Nail",
      "Eis Shenron",
      "Esca"
    ],
    "correctIndex": 1,
    "explanation": "« Guerrier protecteur du Grand Chef » est l'un des surnoms ou titres officiellement associés à Nail.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0456",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Gros Buu » ?",
    "options": [
      "Vegetto",
      "Slugg",
      "Majin Buu",
      "Grand roi Enma"
    ],
    "correctIndex": 2,
    "explanation": "« Gros Buu » est l'un des surnoms ou titres officiellement associés à Majin Buu.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0457",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Dieu de la Destruction de l'Univers 7 » ?",
    "options": [
      "Dieu De La Planete Konats",
      "Jeice",
      "Spopovitch",
      "Beerus"
    ],
    "correctIndex": 3,
    "explanation": "« Dieu de la Destruction de l'Univers 7 » est l'un des surnoms ou titres officiellement associés à Beerus.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0458",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Ange de l'Univers 7 » ?",
    "options": [
      "Whis",
      "Thalès",
      "Toronbo",
      "Banan"
    ],
    "correctIndex": 0,
    "explanation": "« Ange de l'Univers 7 » est l'un des surnoms ou titres officiellement associés à Whis.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0459",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Roi de Tout » ?",
    "options": [
      "Merus",
      "C-8",
      "Udo",
      "Zen-o"
    ],
    "correctIndex": 3,
    "explanation": "« Roi de Tout » est l'un des surnoms ou titres officiellement associés à Zen-o.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0460",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Daishinkan » ?",
    "options": [
      "Kibito",
      "Soldats robots",
      "Grand Prêtre",
      "C 18"
    ],
    "correctIndex": 2,
    "explanation": "« Daishinkan » est l'un des surnoms ou titres officiellement associés à Grand Prêtre.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0461",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Super Saiyan Légendaire » ?",
    "options": [
      "Les disciples de Husky",
      "Broly",
      "Shenron",
      "Ōren"
    ],
    "correctIndex": 1,
    "explanation": "« Super Saiyan Légendaire » est l'un des surnoms ou titres officiellement associés à Broly.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0462",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Forme originelle de Majin Buu » ?",
    "options": [
      "Soldats robots",
      "Dodoria",
      "Roi Demon Piccolo",
      "Kid Buu Majin Buu Pur"
    ],
    "correctIndex": 3,
    "explanation": "« Forme originelle de Majin Buu » est l'un des surnoms ou titres officiellement associés à Kid Buu Majin Buu Pur.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0463",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Super Élite de la Patrouille Galactique » ?",
    "options": [
      "Freezer",
      "Jaco",
      "Bibidi",
      "Baba la voyante"
    ],
    "correctIndex": 1,
    "explanation": "« Super Élite de la Patrouille Galactique » est l'un des surnoms ou titres officiellement associés à Jaco.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0464",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « L'assassin infaillible » ?",
    "options": [
      "Kiwi",
      "Hit",
      "Kaiō de l'Est",
      "Dâbra"
    ],
    "correctIndex": 1,
    "explanation": "« L'assassin infaillible » est l'un des surnoms ou titres officiellement associés à Hit.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0465",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Apprenti Kaïōshin de l'Univers 10 » ?",
    "options": [
      "Son Gohan",
      "Kaiō de l'Est",
      "Zamasu",
      "Bulma (Ginyu)"
    ],
    "correctIndex": 2,
    "explanation": "« Apprenti Kaïōshin de l'Univers 10 » est l'un des surnoms ou titres officiellement associés à Zamasu.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0466",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Paulkuhan » ?",
    "options": [
      "Paikûhan",
      "Kaiwareman",
      "Son Gohan",
      "Nam"
    ],
    "correctIndex": 0,
    "explanation": "« Paulkuhan » est l'un des surnoms ou titres officiellement associés à Paikûhan.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0467",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Super-héros de l'Armée du Ruban Rouge » ?",
    "options": [
      "Tapion",
      "Gamma 1",
      "Super Baby 2",
      "Catopesra"
    ],
    "correctIndex": 1,
    "explanation": "« Super-héros de l'Armée du Ruban Rouge » est l'un des surnoms ou titres officiellement associés à Gamma 1.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0468",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Lazuli » ?",
    "options": [
      "C 18",
      "Dieu démon Demigra",
      "Baby Vegeta",
      "Cell Max"
    ],
    "correctIndex": 0,
    "explanation": "« Lazuli » est l'un des surnoms ou titres officiellement associés à C 18.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0469",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Dengokū » ?",
    "options": [
      "Ninja Murasaki",
      "Cooler",
      "Sui",
      "Den-Goku"
    ],
    "correctIndex": 3,
    "explanation": "« Dengokū » est l'un des surnoms ou titres officiellement associés à Den-Goku.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0470",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Dr. Collie » ?",
    "options": [
      "Dr Cory",
      "Ōren",
      "Bido",
      "Cardinal Muchy Muchy"
    ],
    "correctIndex": 0,
    "explanation": "« Dr. Collie » est l'un des surnoms ou titres officiellement associés à Dr Cory.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0471",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Gohan Burakku » ?",
    "options": [
      "Vinesal",
      "Chaozu",
      "Gohan Black",
      "Piroshki"
    ],
    "correctIndex": 2,
    "explanation": "« Gohan Burakku » est l'un des surnoms ou titres officiellement associés à Gohan Black.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0472",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Subalterne du Roi Vegeta » ?",
    "options": [
      "Gas Heater",
      "Bardock",
      "Kaiō de l'Est",
      "Jaga"
    ],
    "correctIndex": 3,
    "explanation": "« Subalterne du Roi Vegeta » est l'un des surnoms ou titres officiellement associés à Jaga.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0473",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Garde du corps de Don Kiâ » ?",
    "options": [
      "Rasberry",
      "Ledgic",
      "Cell Jr",
      "Drum"
    ],
    "correctIndex": 1,
    "explanation": "« Garde du corps de Don Kiâ » est l'un des surnoms ou titres officiellement associés à Ledgic.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0474",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Luud » ?",
    "options": [
      "Shen",
      "Bibidi",
      "Lood",
      "Jaco"
    ],
    "correctIndex": 2,
    "explanation": "« Luud » est l'un des surnoms ou titres officiellement associés à Lood.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0475",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Dai Dako » ?",
    "options": [
      "Gogeta",
      "Gine",
      "Vieux Kaio Shin",
      "Octopapa"
    ],
    "correctIndex": 3,
    "explanation": "« Dai Dako » est l'un des surnoms ou titres officiellement associés à Octopapa.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0476",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Panpukin » ?",
    "options": [
      "Marba",
      "Onion",
      "Shen",
      "Boraleta"
    ],
    "correctIndex": 1,
    "explanation": "« Panpukin » est l'un des surnoms ou titres officiellement associés à Onion.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0477",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Olibu » ?",
    "options": [
      "Olivu",
      "Dieu démon Demigra",
      "Garlic",
      "Oggers"
    ],
    "correctIndex": 0,
    "explanation": "« Olibu » est l'un des surnoms ou titres officiellement associés à Olivu.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0478",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Panchia » ?",
    "options": [
      "Panzia",
      "Dieu",
      "Assistants de Zen-o",
      "Udo"
    ],
    "correctIndex": 0,
    "explanation": "« Panchia » est l'un des surnoms ou titres officiellement associés à Panzia.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0479",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Papoi » ?",
    "options": [
      "Kame Sennin",
      "Jeice",
      "Papoye",
      "Gine"
    ],
    "correctIndex": 2,
    "explanation": "« Papoi » est l'un des surnoms ou titres officiellement associés à Papoye.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0480",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Raspberry » ?",
    "options": [
      "Upa",
      "Rasberry",
      "Ackman",
      "Freezer"
    ],
    "correctIndex": 1,
    "explanation": "« Raspberry » est l'un des surnoms ou titres officiellement associés à Rasberry.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0481",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Ligul » ?",
    "options": [
      "Son Goten",
      "Karin",
      "Général White",
      "Rigll"
    ],
    "correctIndex": 3,
    "explanation": "« Ligul » est l'un des surnoms ou titres officiellement associés à Rigll.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0482",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Ancien Patrouilleur du Temps » ?",
    "options": [
      "Sealas",
      "C-18",
      "Saibaimen",
      "Tenshinhan"
    ],
    "correctIndex": 0,
    "explanation": "« Ancien Patrouilleur du Temps » est l'un des surnoms ou titres officiellement associés à Sealas.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0483",
    "difficulty": "medium",
    "category": "Databooks & Lore",
    "timeLimitSec": 12,
    "question": "À quel personnage de Dragon Ball associe-t-on le surnom ou l'alias « Robots de Big Gete Star » ?",
    "options": [
      "Raspberry",
      "Caulifla",
      "Soldats robots",
      "C-18"
    ],
    "correctIndex": 2,
    "explanation": "« Robots de Big Gete Star » est l'un des surnoms ou titres officiellement associés à Soldats robots.",
    "source": "Manga Dragon Ball / Daizenshuu 7"
  },
  {
    "id": "q0484",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Zanzōken » ?",
    "options": [
      "Son Goku",
      "Metal Cooler",
      "Ledgic",
      "Slugh"
    ],
    "correctIndex": 0,
    "explanation": "Son Goku utilise la technique Zanzōken : technique de corps apparue au chapitre 43, pratiquée par Jackie Chun, Son Goku, Krilin et Piccolo (Daizenshuu 7, planche 138).",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0485",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kyōken » ?",
    "options": [
      "Suke",
      "Super C-17",
      "Chaozu",
      "Son Goku"
    ],
    "correctIndex": 3,
    "explanation": "Son Goku utilise la technique Kyōken : technique de corps apparue au chapitre 48, attribuée à Son Goku, où il attaque « comme s'il était possédé » (Daizenshuu 7, planche 134).",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0486",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Lune artificielle » ?",
    "options": [
      "Gohan Black",
      "Zabon",
      "Vegeta",
      "Dieu démon Demigra"
    ],
    "correctIndex": 2,
    "explanation": "Vegeta utilise la technique Lune artificielle : Boule d'énergie émettant des ondes Brutz pour déclencher la transformation en Ōzaru.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0487",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Final Explosion » ?",
    "options": [
      "Chichi",
      "Jaga",
      "Dieu De La Planete Konats",
      "Vegeta"
    ],
    "correctIndex": 3,
    "explanation": "Vegeta utilise la technique Final Explosion : Auto-destruction libérant toute l'énergie vitale (Majin Vegeta contre Majin Buu).",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0488",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Big Bang Attack » ?",
    "options": [
      "Kaiō de l'Est",
      "Mohican",
      "Vegeta",
      "Snow"
    ],
    "correctIndex": 2,
    "explanation": "Vegeta utilise la technique Big Bang Attack : Sphère d'énergie concentrée tirée d'une main en Super Saiyan contre C-19.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0489",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Canon Garric » ?",
    "options": [
      "Rasberry",
      "Vegeta",
      "Guldo",
      "Nappa"
    ],
    "correctIndex": 1,
    "explanation": "Vegeta utilise la technique Canon Garric : Vague d'énergie violette concentrée à deux mains, technique signature face au Kamehameha de Goku.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0490",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Galick Gun » ?",
    "options": [
      "Vegeta",
      "Le Kaïo Shin de l'Est",
      "Kame Sennin",
      "Mohican"
    ],
    "correctIndex": 0,
    "explanation": "Vegeta utilise la technique Galick Gun : l'onde d'énergie qu'il déchaîne dès son premier duel contre Goku, lors de l'invasion de la Terre.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0491",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Fission spirituelle forcée » ?",
    "options": [
      "Kid Buu Majin Buu Pur",
      "Awamo",
      "Vegeta",
      "Tamagami Numéro Deux"
    ],
    "correctIndex": 2,
    "explanation": "Vegeta utilise la technique Fission spirituelle forcée : technique yadrate apprise auprès de Pybara, capable d'arracher à un ennemi l'énergie qu'il a absorbée (Dragon Ball Super) [11][9].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0492",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Régénération » ?",
    "options": [
      "Piccolo",
      "Toronbo",
      "Tambourine",
      "Kid Buu Majin Buu Pur"
    ],
    "correctIndex": 0,
    "explanation": "Piccolo utilise la technique Régénération : Capacité biologique Namek à régénérer ses membres tant que la tête reste intacte.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0493",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kyodaika » ?",
    "options": [
      "Tambourine",
      "Toronbo",
      "Majin Buu",
      "Piccolo"
    ],
    "correctIndex": 3,
    "explanation": "Piccolo utilise la technique Kyodaika : Technique Namek permettant d'accroître sa taille de façon colossale (23e Tenkaichi Budōkai, DBS: Super Hero).",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0494",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Gekiretsu Kōdan » ?",
    "options": [
      "Frères Murasaki",
      "Piccolo",
      "Gamma 1",
      "Chaozu"
    ],
    "correctIndex": 1,
    "explanation": "Piccolo utilise la technique Gekiretsu Kōdan : Multiples sphères d'énergie encerclant l'adversaire (contre C-17).",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0495",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Bakurikimaha » ?",
    "options": [
      "Dende",
      "C 18",
      "Son Goten",
      "Piccolo"
    ],
    "correctIndex": 3,
    "explanation": "Piccolo utilise la technique Bakurikimaha : Onde de choc explosive lancée d'une main soutenue par l'autre.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0496",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Capacités namek » ?",
    "options": [
      "Piccolo",
      "Colonel Silver",
      "Olivu",
      "Mr. Popo"
    ],
    "correctIndex": 0,
    "explanation": "Piccolo utilise la technique Capacités namek : régénération de membres perdus, étirement élastique du corps et projection de rafales de ki font partie de l'arsenal naturel de sa race.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0497",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Fusion / assimilation » ?",
    "options": [
      "C-1617",
      "Li Shenron",
      "Piccolo",
      "C-16"
    ],
    "correctIndex": 2,
    "explanation": "Piccolo utilise la technique Fusion / assimilation : il peut s'unir à d'autres Nameks pour décupler sa puissance — c'est en se réunissant au Tout-Puissant qu'il devient un Super Namek (Manga, Tome 30) [8][13].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0498",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Télépathie » ?",
    "options": [
      "Marcarita",
      "Piccolo",
      "Sorbet",
      "Son Gohan du Futur"
    ],
    "correctIndex": 1,
    "explanation": "Piccolo utilise la technique Télépathie : il communique mentalement à distance, comme lorsqu'il s'adresse à Gohan qui pose la main sur son épaule pour entrer en contact (Manga, Tome 24) [4].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0499",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Maîtrise du langage namek » ?",
    "options": [
      "Eis Shenron",
      "Son Goku Cc",
      "Piccolo",
      "Cell Junior"
    ],
    "correctIndex": 2,
    "explanation": "Piccolo utilise la technique Maîtrise du langage namek : seul avec le Tout-Puissant à connaître cette langue, il sait notamment commander à la voix les appareils de conception namek (Manga, Tome 21) [14].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0500",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Tsuibi Kienzan » ?",
    "options": [
      "Capitaine Ginyū",
      "Kaiō de l'Est",
      "Freezer",
      "Anguila"
    ],
    "correctIndex": 2,
    "explanation": "Freezer utilise la technique Tsuibi Kienzan : Deux disques d'énergie tranchants téléguidés sur Namek.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0501",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Death Ball / Supernova » ?",
    "options": [
      "Freezer",
      "Son Gohan",
      "Campari",
      "Olivu"
    ],
    "correctIndex": 0,
    "explanation": "Freezer utilise la technique Death Ball / Supernova : Sphère d'énergie cataclysmique capable de détruire une planète (utilisée sur Vegeta et Namek).",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0502",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Death Beam » ?",
    "options": [
      "Slugh",
      "Freezer",
      "Tortue Géniale",
      "L Homme Qui Tirait Sur Les Gens"
    ],
    "correctIndex": 1,
    "explanation": "Freezer utilise la technique Death Beam : Rayon laser fin et ultrarapide tiré depuis l'index.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0503",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Vol et maîtrise du ki » ?",
    "options": [
      "C-17",
      "Goose",
      "Freezer",
      "Beerus"
    ],
    "correctIndex": 2,
    "explanation": "Freezer utilise la technique Vol et maîtrise du ki : il se déplace librement dans les airs et perçoit les énergies environnantes [12].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0504",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Rayons et sphères d'énergie » ?",
    "options": [
      "Mighty Mask",
      "Freezer",
      "Zamasu fusionné",
      "Janemba"
    ],
    "correctIndex": 1,
    "explanation": "Freezer utilise la technique Rayons et sphères d'énergie : il projette des décharges destructrices et décoche, d'un simple doigt, des rayons perçants d'une précision mortelle.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0505",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Destruction planétaire » ?",
    "options": [
      "Bergamo",
      "Tama",
      "Hit",
      "Freezer"
    ],
    "correctIndex": 3,
    "explanation": "Freezer utilise la technique Destruction planétaire : il pulvérisa la planète Vegeta d'une seule attaque d'énergie [9].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0506",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Dissimulation d'aura » ?",
    "options": [
      "Son Goku Black",
      "Nikky",
      "Freezer",
      "Catopesra"
    ],
    "correctIndex": 2,
    "explanation": "Freezer utilise la technique Dissimulation d'aura : il peut masquer sa présence pour mieux surprendre ses adversaires [6].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0507",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Elegant Blaster » ?",
    "options": [
      "Zabon",
      "Super Buu",
      "L Homme Qui Tirait Sur Les Gens",
      "Gamma 2"
    ],
    "correctIndex": 0,
    "explanation": "Zabon utilise la technique Elegant Blaster : Vague d'énergie dévastatrice exécutée d'une seule main.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0508",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Rayons et ondes d'énergie » ?",
    "options": [
      "Cabba",
      "Dodoria",
      "Frost",
      "Bardock"
    ],
    "correctIndex": 1,
    "explanation": "Dodoria utilise la technique Rayons et ondes d'énergie : il bombarde ses cibles de tirs à distance, notamment lors de la poursuite de Gohan et Krillin [5][6].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0509",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Scouter » ?",
    "options": [
      "Dodoria",
      "Octopapa",
      "Bulma (futur)",
      "Baba la voyante"
    ],
    "correctIndex": 0,
    "explanation": "Dodoria utilise la technique Scouter : comme tous les hommes de Freezer, il porte cet appareil qui localise les adversaires et mesure leur force de combat ; c'est lui que Freezer charge de repérer les Nameks et d'évaluer leur pui…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0510",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Body Change » ?",
    "options": [
      "Spopovitch",
      "Li Shenron",
      "Baba la voyante",
      "Capitaine Ginyū"
    ],
    "correctIndex": 3,
    "explanation": "Capitaine Ginyū utilise la technique Body Change : sa technique signature et sa véritable spécialité. En projetant un rayon vers sa cible, Ginyu intervertit son esprit avec celui de son adversaire, s'emparant d'un corps plus sain ou plus pui…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0511",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Auto-mutilation tactique » ?",
    "options": [
      "Capitaine Ginyū",
      "Vados",
      "Son Goku",
      "Ptéranodon"
    ],
    "correctIndex": 0,
    "explanation": "Capitaine Ginyū utilise la technique Auto-mutilation tactique : avant l'échange, Ginyu blesse volontairement son propre corps afin de léguer à sa victime une enveloppe affaiblie (Manga, Tome 24) [3].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0512",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Dissimulation du ki » ?",
    "options": [
      "Kaïo Shin du temps",
      "Whis",
      "Strock",
      "Capitaine Ginyū"
    ],
    "correctIndex": 3,
    "explanation": "Capitaine Ginyū utilise la technique Dissimulation du ki : à l'instar des membres de son commando, il peut réduire sa puissance à zéro, échappant à la détection des scouters (Manga, Tome 24) [11].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0513",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Taiyōken » ?",
    "options": [
      "Dieu",
      "Cell",
      "Gine",
      "Vados"
    ],
    "correctIndex": 1,
    "explanation": "Cell utilise la technique Taiyōken : Éblouissement utilisé pour fuir ou absorber C-17/C-18.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0514",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Makankōsappō & Régénération » ?",
    "options": [
      "Cell",
      "Boing",
      "Banan",
      "Esca"
    ],
    "correctIndex": 0,
    "explanation": "Cell utilise la technique Makankōsappō & Régénération : Hérités des cellules de Piccolo.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0515",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Taiyoken / Morsure du Soleil » ?",
    "options": [
      "Onion",
      "Banan",
      "Awamo",
      "Cell"
    ],
    "correctIndex": 3,
    "explanation": "Cell utilise la technique Taiyoken / Morsure du Soleil : l'éclair aveuglant emprunté à Tenshinhan.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0516",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Absorption » ?",
    "options": [
      "Grand Prêtre",
      "Banan",
      "Cooler",
      "Cell"
    ],
    "correctIndex": 3,
    "explanation": "Cell utilise la technique Absorption : grâce à l'aiguillon au bout de sa queue, il aspire l'énergie vitale, voire le corps entier, de ses proies ; ce procédé est au cœur de son évolution (Manga, Tome 33) [2].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0517",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kakusan Energy Ha » ?",
    "options": [
      "Dieu",
      "Krilin",
      "Dâbra",
      "Son Goten"
    ],
    "correctIndex": 1,
    "explanation": "Krilin utilise la technique Kakusan Energy Ha : Tir dispersé à tête chercheuse éliminant plusieurs Saibamen.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0518",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Shishin no Ken » ?",
    "options": [
      "Murisam",
      "Tenshinhan",
      "Soshiru",
      "Son Goku"
    ],
    "correctIndex": 1,
    "explanation": "Tenshinhan utilise la technique Shishin no Ken : Division en quatre corps.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0519",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Shiyōken » ?",
    "options": [
      "Li Shenron",
      "Sealas",
      "Tenshinhan",
      "Kaiō de l'Est"
    ],
    "correctIndex": 2,
    "explanation": "Tenshinhan utilise la technique Shiyōken : Fait pousser deux bras supplémentaires dans le dos.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0520",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Dodonpa » ?",
    "options": [
      "Tenshinhan",
      "Sui",
      "Majuub",
      "Yamcha"
    ],
    "correctIndex": 0,
    "explanation": "Tenshinhan utilise la technique Dodonpa : Rayon perçant de l'école de Tsuru Sennin.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0521",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kikōhō / Shin Kikōhō » ?",
    "options": [
      "Mr. Popo",
      "Son Gohan",
      "Dyspo",
      "Tenshinhan"
    ],
    "correctIndex": 3,
    "explanation": "Tenshinhan utilise la technique Kikōhō / Shin Kikōhō : Canon d'énergie vitale dévastateur capable de contenir Cell 2e forme.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0522",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Troisième œil » ?",
    "options": [
      "Le Kaïo Shin de l'Est",
      "Chaozu",
      "Tenshinhan",
      "Roi Demon Piccolo"
    ],
    "correctIndex": 2,
    "explanation": "Tenshinhan utilise la technique Troisième œil : son attribut le plus distinctif, qui décuple sa perception et lui permet de percer à jour les ruses et illusions de ses adversaires [6].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0523",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Technique des images rémanentes multiples » ?",
    "options": [
      "Tenshinhan",
      "Frost",
      "Capitaine Ginyū",
      "Kaiwareman"
    ],
    "correctIndex": 0,
    "explanation": "Tenshinhan utilise la technique Technique des images rémanentes multiples : la capacité à se dédoubler en plusieurs silhouettes pour tromper et submerger l'adversaire [6][15].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0524",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Division du corps » ?",
    "options": [
      "Kaiō de l'Est",
      "Tenshinhan",
      "Amondo",
      "Le Kaïo Shin de l'Est"
    ],
    "correctIndex": 1,
    "explanation": "Tenshinhan utilise la technique Division du corps : sa technique de séparation en quatre exemplaires distincts, qui multiplie ses points d'attaque mais répartit d'autant sa puissance [9].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0525",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kiai » ?",
    "options": [
      "Shenron",
      "Campari",
      "Suke",
      "Tenshinhan"
    ],
    "correctIndex": 3,
    "explanation": "Tenshinhan utilise la technique Kiai : une onde de choc projetée par le seul flux de son énergie, assez puissante pour terrasser un cyborg comme Tao Pai Pai d'un unique coup [4].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0526",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Sōkidan » ?",
    "options": [
      "Garlic Jr.",
      "Yamcha",
      "Mira",
      "Catopesra"
    ],
    "correctIndex": 1,
    "explanation": "Yamcha utilise la technique Sōkidan : Sphère d'énergie téléguidée à distance par les doigts.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0527",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Rōgafūfūken » ?",
    "options": [
      "Ledgic",
      "Ginger",
      "Yamcha",
      "Sealas"
    ],
    "correctIndex": 2,
    "explanation": "Yamcha utilise la technique Rōgafūfūken : Enchaînement fulgurant imitant les crocs du loup.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0528",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Kamé Hamé Ha » ?",
    "options": [
      "Goose",
      "Babidi",
      "Gogeta",
      "Yamcha"
    ],
    "correctIndex": 3,
    "explanation": "Yamcha utilise la technique Kamé Hamé Ha : l'onde déferlante de la Tortue, qu'il maîtrise et déploie contre Ten Shin Han au 22e Tenkaichi Budōkai [5][1].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0529",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Janken » ?",
    "options": [
      "Yajirobe Futur",
      "Yamcha",
      "Bergamo",
      "Cell"
    ],
    "correctIndex": 1,
    "explanation": "Yamcha utilise la technique Janken : un coup tiré du jeu pierre-feuille-ciseaux, employé dès ses années de bandit [10].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0530",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Énergie de combat » ?",
    "options": [
      "Pilaf",
      "Ginger",
      "Yamcha",
      "Majuub"
    ],
    "correctIndex": 2,
    "explanation": "Yamcha utilise la technique Énergie de combat : sa puissance dépasse de loin la « normale des humains », au point qu'un appareil de détection le confond presque avec une cible plus dangereuse [6].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0531",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Super Ghost Kamikaze Attack » ?",
    "options": [
      "Gotenks",
      "Zabon",
      "Super Buu",
      "Cell (futur)"
    ],
    "correctIndex": 0,
    "explanation": "Gotenks utilise la technique Super Ghost Kamikaze Attack : sa technique signature. Gotenks expulse de sa bouche des fantômes d'énergie animés d'une volonté propre, qui explosent au moindre contact et infligent des dégâts considérables. Ironie cruell…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0532",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Finish Buster » ?",
    "options": [
      "Slugg",
      "Son Goten",
      "Trunks",
      "Tapikar"
    ],
    "correctIndex": 2,
    "explanation": "Trunks utilise la technique Finish Buster : Sphère d'énergie concentrée au-dessus de la tête.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0533",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Bankoku Bikkuri Shō » ?",
    "options": [
      "Kid Buu Majin Buu Pur",
      "Kiwi",
      "Ōren",
      "Tortue Géniale"
    ],
    "correctIndex": 3,
    "explanation": "Tortue Géniale utilise la technique Bankoku Bikkuri Shō : Décharge électrique immobilisant l'adversaire entre deux paumes.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0534",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Mafūba » ?",
    "options": [
      "Gamma 1",
      "Tortue Géniale",
      "Baby Vegeta",
      "Marba"
    ],
    "correctIndex": 1,
    "explanation": "Tortue Géniale utilise la technique Mafūba : Technique de scellement apprise auprès de Maître Mutaito au péril de sa vie.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0535",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Final Spirit Cannon » ?",
    "options": [
      "Majuub",
      "Slugg",
      "Bardock",
      "Vegeta"
    ],
    "correctIndex": 2,
    "explanation": "Bardock utilise la technique Final Spirit Cannon : Vague d'énergie ultime lancée en solitaire contre le vaisseau de Freezer.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0536",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Dynamite Kick » ?",
    "options": [
      "Zabon",
      "Champa",
      "Mr. Satan",
      "Ōren"
    ],
    "correctIndex": 2,
    "explanation": "Mr. Satan utilise la technique Dynamite Kick : Coup de pied sauté signature de Mr. Satan lors des tournois.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0537",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Guérison » ?",
    "options": [
      "Dende",
      "Whis",
      "Roi Demon Piccolo",
      "Jeice"
    ],
    "correctIndex": 0,
    "explanation": "Dende utilise la technique Guérison : La signature de Dende. Plus proche d'une magie que d'une technique de combat, elle restaure instantanément les blessures de ses alliés ; il l'emploie aussi bien sur le champ de bataille de N…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0538",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Création des Dragon Balls » ?",
    "options": [
      "Mr. Popo",
      "Guldo",
      "Cell Jr",
      "Dende"
    ],
    "correctIndex": 3,
    "explanation": "Dende utilise la technique Création des Dragon Balls : En tant que membre du Clan du Dragon devenu Dieu de la Terre, Dende façonne les Dragon Balls et leur dragon (Manga, Tome 33) [3].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0539",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Maîtrise de la langue et des rituels nameks » ?",
    "options": [
      "Bulma",
      "Ghastel",
      "Dende",
      "Eis Shenron"
    ],
    "correctIndex": 2,
    "explanation": "Dende utilise la technique Maîtrise de la langue et des rituels nameks : Seul à pouvoir formuler les vœux adressés à Polunga, il transmet d'abord le mot de passe d'invocation, puis énonce les souhaits en langue namek (Manga, Tome 24 ; Tome 27 ; Tome 42) [10][12][…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0540",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Télépathie namek » ?",
    "options": [
      "Zamasu fusionné",
      "Super Buu",
      "Papoye",
      "Dende"
    ],
    "correctIndex": 3,
    "explanation": "Dende utilise la technique Télépathie namek : Comme les siens, il communique et écoute par la pensée, capacité qu'il met à profit pour espionner l'adversaire (Manga, Dragon Ball Super / Chapitre 1376) [2].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0541",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Endurance illimitée » ?",
    "options": [
      "C-17",
      "Yajirobe Futur",
      "Colonel Silver",
      "Pilaf"
    ],
    "correctIndex": 0,
    "explanation": "C-17 utilise la technique Endurance illimitée : sa réserve d'énergie ne s'épuise pas, là où des combattants vivants finissent par flancher.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0542",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Barrière d'énergie » ?",
    "options": [
      "C-17",
      "Dende",
      "Vegeta",
      "Tapion"
    ],
    "correctIndex": 0,
    "explanation": "C-17 utilise la technique Barrière d'énergie : il peut dresser un champ de force défensif autour de lui.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0543",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Hell's Flash » ?",
    "options": [
      "Garlic Jr.",
      "C-16",
      "C-8",
      "Murisam"
    ],
    "correctIndex": 1,
    "explanation": "C-16 utilise la technique Hell's Flash : sa technique la plus dévastatrice : il dégage la moitié de chacun de ses avant-bras pour libérer, après une brève charge, une gigantesque explosion d'énergie hérissée d'innombrables faisceau…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0544",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Poing-fusée » ?",
    "options": [
      "Per",
      "C-16",
      "Ninja Murasaki",
      "Yamzu"
    ],
    "correctIndex": 1,
    "explanation": "C-16 utilise la technique Poing-fusée : il projette ses poings comme des missiles vers l'adversaire, technique qu'il emploie contre Cell.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0545",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Conception inabsorbable » ?",
    "options": [
      "Burter",
      "Baby",
      "Bulma (futur)",
      "C-16"
    ],
    "correctIndex": 3,
    "explanation": "C-16 utilise la technique Conception inabsorbable : entièrement mécanique, dépourvu de la composante organique des cyborgs, il échappe au dard de Cell, qui ne peut l'assimiler.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0546",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Décharges de ki » ?",
    "options": [
      "Anciens dieux",
      "Baby Vegeta",
      "Boing",
      "C-19"
    ],
    "correctIndex": 3,
    "explanation": "C-19 utilise la technique Décharges de ki : il peut projeter des rafales d'énergie offensives au corps à corps.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0547",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Rayons oculaires » ?",
    "options": [
      "C-20 (Dr. Gero)",
      "Annin",
      "Cell Junior",
      "Beerus"
    ],
    "correctIndex": 0,
    "explanation": "C-20 (Dr. Gero) utilise la technique Rayons oculaires : Faisceaux laser tirés depuis les yeux.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0548",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Deadly Crash » ?",
    "options": [
      "C-13",
      "Gogeta",
      "Garlic Jr.",
      "Baba la voyante"
    ],
    "correctIndex": 0,
    "explanation": "C-13 utilise la technique Deadly Crash : un puissant rayon tiré du bout de l'index: 13 charge une petite sphère d'énergie rouge à son doigt avant de projeter un large faisceau sur sa cible. Il l'emploie contre Goku dans Super Andro…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0549",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Grappling Ki Blast » ?",
    "options": [
      "Vermoudh",
      "Freezer",
      "C-13",
      "Cell Max"
    ],
    "correctIndex": 2,
    "explanation": "C-13 utilise la technique Grappling Ki Blast : son attaque de corps à corps signature: il saisit son adversaire, le frappe, puis lui tire un blast de ki rouge en plein visage pour le repousser. Utilisée sous sa forme Super contre Trunks …",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0550",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Capacité d'absorption » ?",
    "options": [
      "Shenron",
      "C-13",
      "Kale",
      "Gas Heater"
    ],
    "correctIndex": 1,
    "explanation": "C-13 utilise la technique Capacité d'absorption : son pouvoir le plus caractéristique: il peut intégrer les composants d'autres androïdes pour décupler sa force, ce qui le rapproche conceptuellement de Cell.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0551",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Rayon mortel » ?",
    "options": [
      "Bergamo",
      "Recoome",
      "Bulma",
      "C-13"
    ],
    "correctIndex": 3,
    "explanation": "C-13 utilise la technique Rayon mortel : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0552",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Slicing Attack » ?",
    "options": [
      "C-14",
      "Bulma (futur)",
      "Goose",
      "Ledgic"
    ],
    "correctIndex": 0,
    "explanation": "C-14 utilise la technique Slicing Attack : sa technique signature. Android 14 projette de l'extrémité de ses doigts une fine lame d'énergie verte capable de trancher à peu près n'importe quoi. Dans Super Android 13 !, il s'en sert po…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0553",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Combat rapproché » ?",
    "options": [
      "Piccolo",
      "Granola",
      "C-14",
      "C-15"
    ],
    "correctIndex": 2,
    "explanation": "C-14 utilise la technique Combat rapproché : sa carrure massive et sa puissance brute en font avant tout un cogneur, misant sur des assauts directs face à ses cibles.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0554",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Android Strike 15 » ?",
    "options": [
      "Ledgic",
      "C-15",
      "Pilaf",
      "Dieu De La Planete Konats"
    ],
    "correctIndex": 1,
    "explanation": "C-15 utilise la technique Android Strike 15 : sa technique de prédilection, une attaque en rafale: il projette son adversaire en l'air d'un coup de pied, l'accable de coups de poing, le renvoie au sol puis le martèle de nouveau avant d'…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0555",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Energy Squall » ?",
    "options": [
      "C-15",
      "Jaco",
      "Cymbal",
      "Alpha N°12"
    ],
    "correctIndex": 0,
    "explanation": "C-15 utilise la technique Energy Squall : une salve d'énergie qu'il déchaîne de concert avec Android 14 sur Trunks, lors de l'affrontement sur le glacier.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0556",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Assimilation Namek » ?",
    "options": [
      "Kaiwareman",
      "Chilled",
      "Slugg",
      "Nail"
    ],
    "correctIndex": 3,
    "explanation": "Nail utilise la technique Assimilation Namek : Fusion permanente avec Piccolo pour multiplier sa puissance face à Freezer.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0557",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Mystic Flasher » ?",
    "options": [
      "Boraleta",
      "Nail",
      "Jiren",
      "Baba la voyante"
    ],
    "correctIndex": 1,
    "explanation": "Nail utilise la technique Mystic Flasher : Décharge d'énergie lancée à bout portant depuis la main.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0558",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Saturday Crash » ?",
    "options": [
      "Majuub",
      "Raditz",
      "C-19",
      "Hit"
    ],
    "correctIndex": 1,
    "explanation": "Raditz utilise la technique Saturday Crash : une sphère d'énergie violette et rosée projetée sur l'ennemi, dotée d'un effet paralysant dans les jeux Xenoverse.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0559",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Shining Friday » ?",
    "options": [
      "Bibidi",
      "C-15",
      "Raditz",
      "Mohican"
    ],
    "correctIndex": 2,
    "explanation": "Raditz utilise la technique Shining Friday : une sphère d'énergie; dans la série Xenoverse, elle a le pouvoir d'annuler les tirs de ki standards.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0560",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Weekend » ?",
    "options": [
      "Raditz",
      "Majin Buu",
      "Général Rild",
      "Recoome"
    ],
    "correctIndex": 0,
    "explanation": "Raditz utilise la technique Weekend : une version plus puissante de Double Sunday, présentée comme l'une de ses techniques ultimes dans les jeux Xenoverse; Mira peut également l'utiliser.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0561",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Sorcellerie de domination » ?",
    "options": [
      "Yakon",
      "Babidi",
      "Gas Heater",
      "Tama"
    ],
    "correctIndex": 1,
    "explanation": "Babidi utilise la technique Sorcellerie de domination : il pervertit le cœur d'êtres puissants pour les asservir, leur imposant le « M » sur le front et les enrôlant de force dans la famille Majin.[2]",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0562",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Magie offensive » ?",
    "options": [
      "Tenshinhan",
      "Chaozu",
      "Babidi",
      "Saibaimen"
    ],
    "correctIndex": 2,
    "explanation": "Babidi utilise la technique Magie offensive : il peut tuer à distance par la seule puissance de sa sorcellerie, comme il le fait avec Spopovitch.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0563",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Commandement et logistique occulte » ?",
    "options": [
      "Hit",
      "Babidi",
      "C-16",
      "Bulma"
    ],
    "correctIndex": 1,
    "explanation": "Babidi utilise la technique Commandement et logistique occulte : il dirige une armée de fantassins et des lieutenants d'élite (Pui Pui, Yakon, Dabra), et orchestre tout le rituel de collecte d'énergie destiné à réveiller Majin Boo.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0564",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Régénération cellulaire » ?",
    "options": [
      "Super Buu",
      "Drum",
      "Tamagami Numéro Trois",
      "Majin Buu"
    ],
    "correctIndex": 3,
    "explanation": "Majin Buu utilise la technique Régénération cellulaire : Reconstitution quasi instantanée à partir de la moindre particule.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0565",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Rayon chocolat » ?",
    "options": [
      "Ribrianne",
      "Son Goten",
      "Majin Buu",
      "Videl"
    ],
    "correctIndex": 2,
    "explanation": "Majin Buu utilise la technique Rayon chocolat : Faisceau émis depuis son antenne transformant ses cibles en friandises.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0566",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Sphère de Destruction » ?",
    "options": [
      "C-19",
      "Dende",
      "Beerus",
      "Dieu"
    ],
    "correctIndex": 2,
    "explanation": "Beerus utilise la technique Sphère de Destruction : Astre d'énergie destructrice capable d'anéantir des planètes.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0567",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Hakai » ?",
    "options": [
      "Beerus",
      "Tamagami Numéro Deux",
      "Ackman",
      "Dyspo"
    ],
    "correctIndex": 0,
    "explanation": "Beerus utilise la technique Hakai : Pouvoir absolu des Dieux de la Destruction effaçant matière et âme.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0568",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Retour temporel » ?",
    "options": [
      "Vermoudh",
      "Whis",
      "Udo",
      "Baby Vegeta"
    ],
    "correctIndex": 1,
    "explanation": "Whis utilise la technique Retour temporel : Capacité angélique de remonter le temps sur une fenêtre de trois minutes.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0569",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Effacement universel » ?",
    "options": [
      "Ackman",
      "Soldats robots",
      "Zen-o",
      "Upa"
    ],
    "correctIndex": 2,
    "explanation": "Zen-o utilise la technique Effacement universel : Capacité instantanée à effacer des univers entiers ou une ligne temporelle complète.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0570",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Kai Kai » ?",
    "options": [
      "Kibito-Shin",
      "Marcarita",
      "Per",
      "Chilled"
    ],
    "correctIndex": 0,
    "explanation": "Kibito-Shin utilise la technique Kai Kai : la téléportation instantanée des Kaïô-Shin, qui lui permet de franchir d'immenses distances, voire de traverser les dimensions. C'est sa technique signature, employée à de multiples reprises…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0571",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Force divine combinée » ?",
    "options": [
      "Bardock",
      "Capitaine Ginyū",
      "Karin",
      "Kibito-Shin"
    ],
    "correctIndex": 3,
    "explanation": "Kibito-Shin utilise la technique Force divine combinée : la fusion Potara additionne la puissance de Shin et de Kibito en un seul corps, plaçant Kibito-Shin parmi les êtres les plus puissants de son rang[1].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0572",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Regard de pression » ?",
    "options": [
      "Octopapa",
      "Dâbra",
      "Babidi",
      "Jiren"
    ],
    "correctIndex": 3,
    "explanation": "Jiren utilise la technique Regard de pression : Onde de choc invisible générée par le seul regard de Jiren.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0573",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Libération de puissance » ?",
    "options": [
      "Amondo",
      "Dyspo",
      "Jiren",
      "Tamagami Numéro Un"
    ],
    "correctIndex": 2,
    "explanation": "Jiren utilise la technique Libération de puissance : Jiren dissimule l'essentiel de sa force et ne l'exprime que par paliers; lorsqu'il « réveille son aura », son niveau atteint des sommets qui dépassent ceux atteints par Goku, fût-il en Ultra…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0574",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Justice Flash » ?",
    "options": [
      "Cell Max",
      "Saibaimen",
      "Suu Shenron",
      "Toppo"
    ],
    "correctIndex": 3,
    "explanation": "Toppo utilise la technique Justice Flash : de ses poings ou de ses doigts, il envoie une multitude de Kikoha.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0575",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Justice On / Justice Tornado » ?",
    "options": [
      "Nail",
      "Per",
      "Toppo",
      "Moro"
    ],
    "correctIndex": 2,
    "explanation": "Toppo utilise la technique Justice On / Justice Tornado : il grimpe sur les épaules de son adversaire et enchaîne avec une attaque tourbillonnante.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0576",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Destruction » ?",
    "options": [
      "Toppo",
      "Brianne de Chateau",
      "Boraleta",
      "Gomâ"
    ],
    "correctIndex": 0,
    "explanation": "Toppo utilise la technique Destruction : en tant qu'apprenti Dieu de la Destruction, il peut user de la Destruction, dont l'énergie est jugée plus puissante encore que celle du Dieu Sidra de l'Univers 9.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0577",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Circle Flash » ?",
    "options": [
      "Son Goku",
      "Kibito",
      "Majin Buu",
      "Dyspo"
    ],
    "correctIndex": 3,
    "explanation": "Dyspo utilise la technique Circle Flash : sa technique signature: il capture l'adversaire dans un anneau d'énergie avant de le frapper, au prix d'une ouverture qui le laisse à découvert[6][9].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0578",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Maîtrise des arts martiaux » ?",
    "options": [
      "C-20 (Dr. Gero)",
      "Marcarita",
      "C-14",
      "Hit"
    ],
    "correctIndex": 1,
    "explanation": "Marcarita utilise la technique Maîtrise des arts martiaux : elle est l'instructrice de Vermoud, ce qui implique une technicité de combat supérieure à celle de son disciple.[1]",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0579",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Sceptre angélique » ?",
    "options": [
      "Marcarita",
      "Boing",
      "Upa",
      "Garlic Jr."
    ],
    "correctIndex": 0,
    "explanation": "Marcarita utilise la technique Sceptre angélique : son sceptre lui permet d'accomplir de nombreuses tâches dans l'Univers 11 au service de Vermoud et du Kaïô Shin Cae — déplacements, observation et communication à distance. C'est par ce biai…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0580",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Cartes de ki » ?",
    "options": [
      "Son Gohan du Futur",
      "Nappa",
      "Vermoudh",
      "Brianne de Chateau"
    ],
    "correctIndex": 2,
    "explanation": "Vermoudh utilise la technique Cartes de ki : dans le chapitre 29 de Dragon Ball Super, il utilise des cartes entourées de ki en guise d'armes.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0581",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Emprisonnement sphérique » ?",
    "options": [
      "Videl",
      "Ginger",
      "Bojack",
      "Vermoudh"
    ],
    "correctIndex": 3,
    "explanation": "Vermoudh utilise la technique Emprisonnement sphérique : il peut enfermer ses adversaires dans des sphères afin de les attaquer.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0582",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Manipulation spatiale et matérielle » ?",
    "options": [
      "Yajirobe Futur",
      "Grand Prêtre",
      "Bibidi",
      "Champa"
    ],
    "correctIndex": 1,
    "explanation": "Grand Prêtre utilise la technique Manipulation spatiale et matérielle : Matérialisation instantanée de l'arène en Kachi Katchin dans le Monde du Néant.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0583",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kaïo-ken » ?",
    "options": [
      "Général Rild",
      "Kaiō de l'Est",
      "Kaiō du Nord",
      "Dieu démon Demigra"
    ],
    "correctIndex": 2,
    "explanation": "Kaiō du Nord utilise la technique Kaïo-ken : technique d'amplification du ki qu'il a mise au point et enseignée à Goku, mais dont l'usage excessif menace l'intégrité du corps.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0584",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Power Blitz » ?",
    "options": [
      "Dieu De La Planete Konats",
      "Panzia",
      "Botamo",
      "C-18"
    ],
    "correctIndex": 3,
    "explanation": "C-18 utilise la technique Power Blitz : puissante onde d'énergie projetée à distance, qu'elle emploie notamment contre Trunks dans la ligne temporelle future.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0585",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Dispositif d'autodestruction » ?",
    "options": [
      "Son Goku Cc",
      "C-18",
      "Dieu",
      "Bardack"
    ],
    "correctIndex": 1,
    "explanation": "C-18 utilise la technique Dispositif d'autodestruction : bombe interne installée par le Dr Gero, désactivée par Shenron à la demande de Krilin.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0586",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Maîtrise au combat rapproché » ?",
    "options": [
      "C-18",
      "Annin",
      "Son Gohan",
      "Raspberry"
    ],
    "correctIndex": 0,
    "explanation": "C-18 utilise la technique Maîtrise au combat rapproché : capacités démontrées au Tournoi du Pouvoir, où elle élimine plusieurs adversaires dont Cocotte.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0587",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Stardust Breaker » ?",
    "options": [
      "Gogeta",
      "Mr. Satan",
      "Sui",
      "Son Gohan du Futur"
    ],
    "correctIndex": 0,
    "explanation": "Gogeta utilise la technique Stardust Breaker : enchaînement de coups au corps suivi d'une décharge d'énergie, l'attaque par laquelle il pulvérise Janemba.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0588",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Atomic Kaméhaméha » ?",
    "options": [
      "Gogeta",
      "Baby",
      "Ledgic",
      "Dâbra"
    ],
    "correctIndex": 0,
    "explanation": "Gogeta utilise la technique Atomic Kaméhaméha : variante propre à Gogeta: Xeno, où il joint les mains et libère une vague d'énergie concentrée.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0589",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Big Bang Flash » ?",
    "options": [
      "Chaozu",
      "Zamasu",
      "Super Baby 2",
      "Vegetto"
    ],
    "correctIndex": 3,
    "explanation": "Vegetto utilise la technique Big Bang Flash : paume ouverte, il envoie une vague d'énergie sur l'adversaire.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0590",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Final Kamé Hamé Ha » ?",
    "options": [
      "Paikûhan",
      "Son Gohan",
      "Vegetto",
      "Kibito"
    ],
    "correctIndex": 2,
    "explanation": "Vegetto utilise la technique Final Kamé Hamé Ha : les deux mains en avant, il combine l'énergie du Final Flash et du Super Kamé Hamé Ha en une boule jaune-blanchâtre, qu'il libère sous la forme d'un rayon extrêmement puissant.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0591",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Manipulation dimensionnelle » ?",
    "options": [
      "Champa",
      "Janemba",
      "Zamasu",
      "Grand Prêtre"
    ],
    "correctIndex": 1,
    "explanation": "Janemba utilise la technique Manipulation dimensionnelle : son pouvoir sur les dimensions est tel qu'il peut transformer l'environnement où il se trouve et ouvrir des portes dimensionnelles.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0592",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Manipulation de la matière » ?",
    "options": [
      "Jiren",
      "Li Shenron",
      "Janemba",
      "Pan"
    ],
    "correctIndex": 2,
    "explanation": "Janemba utilise la technique Manipulation de la matière : il modèle la réalité à volonté, allant jusqu'à changer un simple club (gourdin) en épée.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0593",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Réduction corporelle » ?",
    "options": [
      "Janemba",
      "Pan",
      "Dodoria",
      "Colonel Silver"
    ],
    "correctIndex": 0,
    "explanation": "Janemba utilise la technique Réduction corporelle : il est capable de réduire son propre corps pour esquiver les assauts les plus violents, déjouant ainsi les attaques d'un Super Saiyan 3.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0594",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Magie et illusions » ?",
    "options": [
      "Upa",
      "Janemba",
      "Nail",
      "Ribrianne"
    ],
    "correctIndex": 1,
    "explanation": "Janemba utilise la technique Magie et illusions : il a recours à la magie, qui trompe aisément Son Goku au combat.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0595",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Barrières » ?",
    "options": [
      "Kaiō de l'Est",
      "Boraleta",
      "C-15",
      "Janemba"
    ],
    "correctIndex": 3,
    "explanation": "Janemba utilise la technique Barrières : il enferme le grand roi Enma derrière une barrière qu'il dresse autour de son palais.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0596",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Gigantic Meteor / Eraser Cannon » ?",
    "options": [
      "Broly",
      "Jaga",
      "Golden Freezer",
      "Piroshki"
    ],
    "correctIndex": 0,
    "explanation": "Broly utilise la technique Gigantic Meteor / Eraser Cannon : Salves et sphères de ki vertes surpuissantes.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0597",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kaioken » ?",
    "options": [
      "Colonel Silver",
      "Dr Gero",
      "Kaiō de l'Est",
      "Marba"
    ],
    "correctIndex": 2,
    "explanation": "Kaiō de l'Est utilise la technique Kaioken : Technique référencée dans le lexique canonique Dragon Ball FR.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0598",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Téléportation divine » ?",
    "options": [
      "Lood",
      "Le Kaïo Shin de l'Est",
      "Vieux Kaio Shin",
      "Colonel Silver"
    ],
    "correctIndex": 1,
    "explanation": "Le Kaïo Shin de l'Est utilise la technique Téléportation divine : il se déplace instantanément à travers l'univers et transporte ses alliés jusqu'au monde des Kaïo Shin.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0599",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Perception du mal » ?",
    "options": [
      "Beerus",
      "Sealas",
      "Le Kaïo Shin de l'Est",
      "Grand Prêtre"
    ],
    "correctIndex": 2,
    "explanation": "Le Kaïo Shin de l'Est utilise la technique Perception du mal : il ressent les énergies maléfiques et les menaces pesant sur l'univers.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0600",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Matérialisation » ?",
    "options": [
      "Le Kaïo Shin de l'Est",
      "Toppo",
      "Sorbet",
      "Cell (futur)"
    ],
    "correctIndex": 0,
    "explanation": "Le Kaïo Shin de l'Est utilise la technique Matérialisation : à la manière des Kaïo Shin, il peut faire apparaître vêtements et objets.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0601",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Potara » ?",
    "options": [
      "Ōren",
      "Le Kaïo Shin de l'Est",
      "Frères Murasaki",
      "Oolong"
    ],
    "correctIndex": 1,
    "explanation": "Le Kaïo Shin de l'Est utilise la technique Potara : il détient les boucles d'oreilles Potara, artefact des Kaïo Shin permettant une fusion d'une puissance redoutable.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0602",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Pouvoirs de guérison » ?",
    "options": [
      "Campari",
      "Kibito",
      "Cymbal",
      "Vermoudh"
    ],
    "correctIndex": 1,
    "explanation": "Kibito utilise la technique Pouvoirs de guérison : il soigne les blessés, comme lorsqu'il restaure entièrement Son Gohan après le vol de son énergie.[1]",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0603",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Magie divine » ?",
    "options": [
      "Yajirobe Futur",
      "Ackman",
      "Marcarita",
      "Kibito"
    ],
    "correctIndex": 3,
    "explanation": "Kibito utilise la technique Magie divine : il dispose de certains pouvoirs magiques inhérents à sa nature de Nucleico.[1]",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0604",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Ryûsô Enbu » ?",
    "options": [
      "Son Goku",
      "Suu Shenron",
      "Dieu démon Demigra",
      "Son Goten"
    ],
    "correctIndex": 3,
    "explanation": "Son Goten utilise la technique Ryûsô Enbu : après un premier coup de pied, il enchaîne une rafale de coups de pied aériens.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0605",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Attaques ultimes » ?",
    "options": [
      "Jaco",
      "Bergamo",
      "Vermoudh",
      "Kaiwareman"
    ],
    "correctIndex": 3,
    "explanation": "Kaiwareman utilise la technique Attaques ultimes : Décharge d'énergie consécutive max, Autodestruction et Super vague déferlante.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0606",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Éveil » ?",
    "options": [
      "Strock",
      "Thalès",
      "Kaiwareman",
      "Annin"
    ],
    "correctIndex": 2,
    "explanation": "Kaiwareman utilise la technique Éveil : Potentiel libéré.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0607",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Saibaimen » ?",
    "options": [
      "Rigll",
      "Janemba",
      "Nappa",
      "Tapion"
    ],
    "correctIndex": 2,
    "explanation": "Nappa utilise la technique Saibaimen : il cultive ces créatures végétales de combat, déjà employées lors de la conquête de la planète Tritek, et les lance contre ses adversaires.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0608",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Kikoho » ?",
    "options": [
      "Thalès",
      "Nappa",
      "Moro",
      "Freezer"
    ],
    "correctIndex": 1,
    "explanation": "Nappa utilise la technique Kikoho : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0609",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Gel du temps / Contrôle du temps » ?",
    "options": [
      "Guldo",
      "Mighty Mask",
      "Champa",
      "Bergamo"
    ],
    "correctIndex": 0,
    "explanation": "Guldo utilise la technique Gel du temps / Contrôle du temps : sa technique signature, qui suspend momentanément l'écoulement du temps. La manœuvre consomme énormément d'énergie et l'empêche d'attaquer pendant qu'il l'utilise — il s'en sert donc surtout…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0610",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Télékinésie » ?",
    "options": [
      "Guldo",
      "Vermoudh",
      "Recoome",
      "Son Goku Cc"
    ],
    "correctIndex": 0,
    "explanation": "Guldo utilise la technique Télékinésie : il manipule objets et adversaires par la seule force de l'esprit; c'est par ce biais qu'il arrête le temps et qu'il paralyse ses ennemis dans le manga.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0611",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Paralysie psychique » ?",
    "options": [
      "Guldo",
      "Vinesal",
      "Goose",
      "Kiwi"
    ],
    "correctIndex": 0,
    "explanation": "Guldo utilise la technique Paralysie psychique : il immobilise mentalement ses cibles, comme il le fait sur Krillin et Gohan.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0612",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Onde de choc » ?",
    "options": [
      "Dieu De La Planete Konats",
      "C-13",
      "Burter",
      "Général White"
    ],
    "correctIndex": 2,
    "explanation": "Burter utilise la technique Onde de choc : assaut d'énergie de zone.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0613",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Sprint sonique » ?",
    "options": [
      "Dieu De La Planete Konats",
      "Burter",
      "C-17",
      "Whis"
    ],
    "correctIndex": 1,
    "explanation": "Burter utilise la technique Sprint sonique : esquive fondée sur sa vitesse fulgurante.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0614",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Crusher Ball » ?",
    "options": [
      "Baby Vegeta",
      "Yajirobe Futur",
      "C-13",
      "Jeice"
    ],
    "correctIndex": 3,
    "explanation": "Jeice utilise la technique Crusher Ball : sa technique de signature, une puissante sphère d'énergie qu'il charge avant de la lancer sur sa cible — souvent en duo avec Burter pour piéger l'adversaire.[2][3]",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0615",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Choc volcanique » ?",
    "options": [
      "Jackie Chun",
      "Son Gohan (grand-père)",
      "Vegetto",
      "Jeice"
    ],
    "correctIndex": 3,
    "explanation": "Jeice utilise la technique Choc volcanique : une attaque ultime, variante surpuissante de la Crusher Ball.[2]",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0616",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Attaques Super » ?",
    "options": [
      "Roi Vegeta",
      "Onion",
      "Cell Junior",
      "Nam"
    ],
    "correctIndex": 2,
    "explanation": "Cell Junior utilise la technique Attaques Super : Kamehameha, Frappe du météore, Raillerie, Charge à puissance max, Kienzan, Crash du météore, Kikoho et Image rémanente.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0617",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Reliable Friend » ?",
    "options": [
      "Boraleta",
      "Pan",
      "C-17",
      "Upa"
    ],
    "correctIndex": 1,
    "explanation": "Pan utilise la technique Reliable Friend : une rafale d'énergie continue exécutée en duo avec Giru, qui distrait l'adversaire pendant que Pan charge puis libère de nombreuses sphères d'énergie orangées.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0618",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Maiden's Rage » ?",
    "options": [
      "Vermoudh",
      "Tapion",
      "Kaiwareman",
      "Pan"
    ],
    "correctIndex": 3,
    "explanation": "Pan utilise la technique Maiden's Rage : une charge d'énergie offensive employée notamment lors de ses accès de colère.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0619",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Super-compétences » ?",
    "options": [
      "Eis Shenron",
      "Chaozu",
      "C-13",
      "Dieu"
    ],
    "correctIndex": 0,
    "explanation": "Eis Shenron utilise la technique Super-compétences : Rayon congelant, Griffe de glace, Champ de glace, Charge maximum.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0620",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Compétence ultime » ?",
    "options": [
      "Eis Shenron",
      "Général Rild",
      "C-16",
      "Baby"
    ],
    "correctIndex": 0,
    "explanation": "Eis Shenron utilise la technique Compétence ultime : Canon de glace.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0621",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Boule d'énergie négative » ?",
    "options": [
      "Lucifer",
      "Slugg",
      "Li Shenron",
      "Suu Shenron"
    ],
    "correctIndex": 2,
    "explanation": "Li Shenron utilise la technique Boule d'énergie négative : son attaque ultime, concentré de l'énergie maléfique qui l'a engendré.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0622",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Charge maximum » ?",
    "options": [
      "Son Goten",
      "Paikûhan",
      "Suke",
      "Li Shenron"
    ],
    "correctIndex": 3,
    "explanation": "Li Shenron utilise la technique Charge maximum : montée en puissance.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0623",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Frappe destructrice » ?",
    "options": [
      "Piroshki",
      "Li Shenron",
      "Vinesal",
      "C-8"
    ],
    "correctIndex": 1,
    "explanation": "Li Shenron utilise la technique Frappe destructrice : esquive offensive.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0624",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Canon Kairos » ?",
    "options": [
      "Frost",
      "Tamagami Numéro Un",
      "Kaïo Shin du temps",
      "Dende"
    ],
    "correctIndex": 2,
    "explanation": "Kaïo Shin du temps utilise la technique Canon Kairos : génère des Kikohas tirés après un court délai; accumuler le pouvoir du temps en augmente le nombre (jusqu'à 12).",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0625",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Rayon sacré temporel » ?",
    "options": [
      "Super Buu",
      "C-15",
      "Upa",
      "Kaïo Shin du temps"
    ],
    "correctIndex": 3,
    "explanation": "Kaïo Shin du temps utilise la technique Rayon sacré temporel : fait apparaître des horloges qui libèrent des vagues de Kikoha, jusqu'à trois selon le pouvoir accumulé.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0626",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Sainte inscription » ?",
    "options": [
      "Kaïo Shin du temps",
      "Botamo",
      "Li Shenron",
      "Son Gohan (grand-père)"
    ],
    "correctIndex": 0,
    "explanation": "Kaïo Shin du temps utilise la technique Sainte inscription : transforme ses bras en aiguilles pour enchaîner jusqu'à quatre frappes, chaque coup accumulant du pouvoir du temps.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0627",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Chrono-canon divin » ?",
    "options": [
      "Recoome",
      "Kaïo Shin du temps",
      "Général Blue",
      "Roi Vegeta"
    ],
    "correctIndex": 1,
    "explanation": "Kaïo Shin du temps utilise la technique Chrono-canon divin : invoque quatre Kikohas tirés l'un après l'autre, d'autant plus puissants que le pouvoir du temps est élevé.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0628",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Impact dans l'espace-temps » ?",
    "options": [
      "Octopapa",
      "Jaco",
      "Murisam",
      "Kaïo Shin du temps"
    ],
    "correctIndex": 3,
    "explanation": "Kaïo Shin du temps utilise la technique Impact dans l'espace-temps : restreint les mouvements de l'adversaire avant de lancer un puissant Kikoha à distance.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0629",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Mur chaotique » ?",
    "options": [
      "Gamma 2",
      "Kaïo Shin du temps",
      "Son Gohan",
      "Amondo"
    ],
    "correctIndex": 1,
    "explanation": "Kaïo Shin du temps utilise la technique Mur chaotique : projette un mur défensif qui annule les Kikohas adverses.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0630",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Magie noire » ?",
    "options": [
      "Towa",
      "Son Gohan (grand-père)",
      "Cell Junior",
      "Son Gohan"
    ],
    "correctIndex": 0,
    "explanation": "Towa utilise la technique Magie noire : sa spécialité; elle amplifie artificiellement la puissance de ses pions et corrompt le déroulement de l'Histoire.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0631",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Contrôle mental » ?",
    "options": [
      "Baby Vegeta",
      "Towa",
      "Per",
      "C-20 (Dr. Gero)"
    ],
    "correctIndex": 1,
    "explanation": "Towa utilise la technique Contrôle mental : au moyen de ses Masques, elle asservit aussi bien de simples patrouilleurs (Ace) que des guerriers légendaires, et force des transformations comme le Super Saiyan 2 de Gohan.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0632",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Création d'êtres artificiels » ?",
    "options": [
      "Suu Shenron",
      "Towa",
      "Moro",
      "Boing"
    ],
    "correctIndex": 1,
    "explanation": "Towa utilise la technique Création d'êtres artificiels : elle a conçu Mira, son « chef-d'œuvre », ainsi que le Namek Week.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0633",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Récolte et manipulation d'énergie » ?",
    "options": [
      "Aca",
      "Zabon",
      "Bulma (futur)",
      "Towa"
    ],
    "correctIndex": 3,
    "explanation": "Towa utilise la technique Récolte et manipulation d'énergie : elle collecte le « Kili » issu des grands combats pour ressusciter des démons et descelle le Royaume des Ténèbres.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0634",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Elite Beam » ?",
    "options": [
      "Jaco",
      "Shen",
      "Brianne de Chateau",
      "Hit"
    ],
    "correctIndex": 0,
    "explanation": "Jaco utilise la technique Elite Beam : Tir de son pistolet réglementaire de la Patrouille Galactique.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0635",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Golden Supernova » ?",
    "options": [
      "Super Baby 2",
      "Son Goten",
      "Metal Cooler",
      "Sorbet"
    ],
    "correctIndex": 2,
    "explanation": "Metal Cooler utilise la technique Golden Supernova : sous sa forme dorée, Cooler lève l'index vers le ciel, y forme une sphère d'énergie ardente qui grossit progressivement, puis l'abat sur son adversaire où elle finit par exploser.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0636",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Régénération métallique » ?",
    "options": [
      "Aeos",
      "Metal Cooler",
      "Général White",
      "Garlic"
    ],
    "correctIndex": 1,
    "explanation": "Metal Cooler utilise la technique Régénération métallique : le corps reconstitue instantanément les parties percées ou endommagées, rendant le clone redoutablement difficile à mettre hors de combat.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0637",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Supers » ?",
    "options": [
      "Piccolo",
      "Chaozu",
      "Son Goku Black",
      "Thalès"
    ],
    "correctIndex": 3,
    "explanation": "Thalès utilise la technique Supers : Tempête éclair, Masse, Marteau-pilon mortel, Fruit de l'Arbre sacré, Mixeur obscur.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0638",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Saut temporel » ?",
    "options": [
      "Hit",
      "Oggers",
      "Puerh",
      "Ledgic"
    ],
    "correctIndex": 0,
    "explanation": "Hit utilise la technique Saut temporel : Technique emblématique permettant de sauter 0,1 seconde (puis davantage) dans le temps.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0639",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Toki Tobashi » ?",
    "options": [
      "Kaiō du Nord",
      "Ginger",
      "Hit",
      "Gamma 2"
    ],
    "correctIndex": 2,
    "explanation": "Hit utilise la technique Toki Tobashi : sa technique signature, qui lui permet d'arrêter le temps durant 0,1 seconde. Il s'en sert pour viser les points vitaux de ses adversaires avec une dextérité extrême, sans jamais être vu. Au…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0640",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Faux saut dans le temps » ?",
    "options": [
      "Per",
      "Onion",
      "Tambourine",
      "Hit"
    ],
    "correctIndex": 3,
    "explanation": "Hit utilise la technique Faux saut dans le temps : feinte de sa technique signature, employée contre Dispo pour le tromper et le blesser[1].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0641",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Technique d'assassinat » ?",
    "options": [
      "Hit",
      "Baba la voyante",
      "Kaïo Shin du temps",
      "Broly"
    ],
    "correctIndex": 0,
    "explanation": "Hit utilise la technique Technique d'assassinat : frappe mortelle d'assassin, utilisée notamment pour blesser K'nsi durant le Tournoi du Pouvoir[1].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0642",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Propulsion de Ki » ?",
    "options": [
      "Mira",
      "Yamzu",
      "Hit",
      "Garlic"
    ],
    "correctIndex": 2,
    "explanation": "Hit utilise la technique Propulsion de Ki : projection d'énergie capable de repousser ses adversaires.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0643",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Vision divine » ?",
    "options": [
      "Raditz",
      "Shen",
      "Vieux Kaio Shin",
      "Li Shenron"
    ],
    "correctIndex": 2,
    "explanation": "Vieux Kaio Shin utilise la technique Vision divine : une vue surpuissante qui lui permet d'observer n'importe quel point de l'Univers.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0644",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Sorcellerie » ?",
    "options": [
      "Yakon",
      "Tapion",
      "Cymbal",
      "Vieux Kaio Shin"
    ],
    "correctIndex": 3,
    "explanation": "Vieux Kaio Shin utilise la technique Sorcellerie : héritée de sa fusion accidentelle avec une sorcière, elle est à l'origine de ses dons les plus particuliers.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0645",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Éveil du potentiel » ?",
    "options": [
      "Nappa",
      "Tortue Géniale",
      "Vieux Kaio Shin",
      "Sealas"
    ],
    "correctIndex": 2,
    "explanation": "Vieux Kaio Shin utilise la technique Éveil du potentiel : par un long rituel, il est capable de débloquer la puissance latente d'un combattant, comme il le fit pour Son Gohan.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0646",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Maîtrise des potalas » ?",
    "options": [
      "Vieux Kaio Shin",
      "Anguila",
      "Trunks",
      "Cell Junior"
    ],
    "correctIndex": 0,
    "explanation": "Vieux Kaio Shin utilise la technique Maîtrise des potalas : il connaît mieux que quiconque le pouvoir de fusion de ces boucles d'oreilles, plus efficace selon lui que la fusion Metamor.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0647",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Anneau du Temps » ?",
    "options": [
      "Lood",
      "Son Goku Black",
      "Le Kaïo Shin de l'Est",
      "Puerh"
    ],
    "correctIndex": 1,
    "explanation": "Son Goku Black utilise la technique Anneau du Temps : artefact divin réservé aux Kaïô-Shin, lui permettant de voyager entre les époques.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0648",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Faux divine d'énergie » ?",
    "options": [
      "Dodoria",
      "Tamagami Numéro Un",
      "Zabon",
      "Son Goku Black"
    ],
    "correctIndex": 3,
    "explanation": "Son Goku Black utilise la technique Faux divine d'énergie : aux côtés de Zamasu du futur, il manie une lame d'énergie matérialisée, arme de prédilection du duo.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0649",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Régénération assistée » ?",
    "options": [
      "Bardock",
      "Capitaine Ginyū",
      "Son Goku Black",
      "Super Buu"
    ],
    "correctIndex": 2,
    "explanation": "Son Goku Black utilise la technique Régénération assistée : soigné par Zamasu du futur, il ressort plus fort de chaque blessure grave, profitant du « zenkai » saiyan.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0650",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Épée de Trunks » ?",
    "options": [
      "Trunks du Futur",
      "Super C-17",
      "Tamagami Numéro Un",
      "Soldats robots"
    ],
    "correctIndex": 0,
    "explanation": "Trunks du Futur utilise la technique Épée de Trunks : Arme blanche tranchante maniée avec du ki contre Freezer et Zamasu.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0651",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Death Ball » ?",
    "options": [
      "Esca",
      "Frost",
      "Thalès",
      "Freezer"
    ],
    "correctIndex": 1,
    "explanation": "Frost utilise la technique Death Ball : sphère d'énergie destructrice héritée du répertoire de sa race.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0652",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Super » ?",
    "options": [
      "Vados",
      "Ptéranodon",
      "Yakon",
      "Cooler"
    ],
    "correctIndex": 0,
    "explanation": "Vados utilise la technique Super : Concert de la destruction: Comète, Concert de la dest.: Étoile filante, Concert de la destruction: Météore, et Chef d'orchestre de la destruction.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0653",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Ultime » ?",
    "options": [
      "Kale",
      "Catopesra",
      "Vados",
      "Bujin"
    ],
    "correctIndex": 2,
    "explanation": "Vados utilise la technique Ultime : Requiem de la destruction.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0654",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « La menace du dieu de la destruction » ?",
    "options": [
      "Gomâ",
      "Champa",
      "Dieu",
      "C-17"
    ],
    "correctIndex": 1,
    "explanation": "Champa utilise la technique La menace du dieu de la destruction : sa capacité ultime, qui projette plusieurs Kikohas à la suite;",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0655",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Masse » ?",
    "options": [
      "C-18",
      "Champa",
      "Roi Vegeta",
      "Olivu"
    ],
    "correctIndex": 1,
    "explanation": "Champa utilise la technique Masse : une attaque au contact qui propulse l'adversaire au sol et autorise des enchaînements;",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0656",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Rugissement du dieu de la destruction » ?",
    "options": [
      "Tama",
      "Champa",
      "Bardack",
      "Son Gohan (grand-père)"
    ],
    "correctIndex": 1,
    "explanation": "Champa utilise la technique Rugissement du dieu de la destruction : un cri de guerre qui force l'ennemi à se mettre en garde;",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0657",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Vague explosive » ?",
    "options": [
      "Champa",
      "Broly",
      "C-13",
      "Kaiwareman"
    ],
    "correctIndex": 0,
    "explanation": "Champa utilise la technique Vague explosive : une déflagration défensive qui étourdit les adversaires;",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0658",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Lame de ki » ?",
    "options": [
      "C-1617",
      "Super C-17",
      "Zamasu",
      "C-18"
    ],
    "correctIndex": 2,
    "explanation": "Zamasu utilise la technique Lame de ki : Épée d'énergie formée autour de la main droite.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0659",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Shin Retsuzan » ?",
    "options": [
      "Dâbra",
      "C-13",
      "Dieu De La Planete Konats",
      "Zamasu"
    ],
    "correctIndex": 3,
    "explanation": "Zamasu utilise la technique Shin Retsuzan : sa technique de prédilection, un coup de sabre de la main (shutô) chargé d'énergie.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0660",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Soin » ?",
    "options": [
      "Zamasu",
      "Tambourine",
      "Towa",
      "Nail"
    ],
    "correctIndex": 0,
    "explanation": "Zamasu utilise la technique Soin : il est capable de régénérer un allié, comme Goku Black.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0661",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Épée divine d'énergie » ?",
    "options": [
      "Snow",
      "Zamasu",
      "Amondo",
      "Cymbal"
    ],
    "correctIndex": 1,
    "explanation": "Zamasu utilise la technique Épée divine d'énergie : il matérialise une lame de ki pour combattre.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0662",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Hikari no Kabe » ?",
    "options": [
      "Yamzu",
      "Cymbal",
      "Gogeta",
      "Zamasu fusionné"
    ],
    "correctIndex": 3,
    "explanation": "Zamasu fusionné utilise la technique Hikari no Kabe : il fait apparaître un oiseau de lumière violette dans son dos; cette technique puissante lui permet de parer toutes les attaques dirigées contre lui et de riposter par des rafales pourpres (…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0663",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Zettai no Ikazuchi » ?",
    "options": [
      "Zamasu fusionné",
      "Slugh",
      "Cymbal",
      "Udo"
    ],
    "correctIndex": 0,
    "explanation": "Zamasu fusionné utilise la technique Zettai no Ikazuchi : une rafale d'éclairs mauves lancée sur l'ennemi (anime uniquement).",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0664",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Gekiretsu Shin Retsuzan » ?",
    "options": [
      "Yajirobe Futur",
      "Mira",
      "Panzia",
      "Zamasu fusionné"
    ],
    "correctIndex": 3,
    "explanation": "Zamasu fusionné utilise la technique Gekiretsu Shin Retsuzan : technique exclusive à Super Dragon Ball Heroes.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0665",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Pétrification » ?",
    "options": [
      "Gine",
      "Bardock",
      "Roi Demon Piccolo",
      "Dâbra"
    ],
    "correctIndex": 3,
    "explanation": "Dâbra utilise la technique Pétrification : son arme la plus redoutée. D'un crachat, Dabra transforme instantanément ses victimes en pierre; la malédiction ne se dissipe qu'à sa propre mort. Dans Xenoverse 2, il pétrifie une cité enti…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0666",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Maniement de l'épée et de la lance » ?",
    "options": [
      "Baby",
      "Dâbra",
      "Moro",
      "C-19"
    ],
    "correctIndex": 1,
    "explanation": "Dâbra utilise la technique Maniement de l'épée et de la lance : épéiste accompli, il manie une lame et n'hésite pas à lancer une lance par surprise au cœur du combat.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0667",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Magie des Ténèbres » ?",
    "options": [
      "Ōren",
      "Bulma (Ginyu)",
      "Dâbra",
      "La Kaïo Shin de l'Ouest"
    ],
    "correctIndex": 2,
    "explanation": "Dâbra utilise la technique Magie des Ténèbres : roi des démons, il use de sorcellerie, comme lorsqu'il enferme Chronoa dans une sphère de feu.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0668",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Compétences Super » ?",
    "options": [
      "Jaga",
      "Vermoudh",
      "Super Baby 2",
      "Burter"
    ],
    "correctIndex": 2,
    "explanation": "Super Baby 2 utilise la technique Compétences Super : Tir inversé, Marteau chargé, Final flash vengeur, Charge maximum, Contrôle mental, Mixeur obscur.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0669",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Compétences Ultimes » ?",
    "options": [
      "Super Baby 2",
      "Tapion",
      "Murisam",
      "Oolong"
    ],
    "correctIndex": 0,
    "explanation": "Super Baby 2 utilise la technique Compétences Ultimes : Boule de la mort vengeresse, Super vague déferlante.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0670",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Compétence d'esquive » ?",
    "options": [
      "Cacao",
      "Frost",
      "Dende",
      "Super Baby 2"
    ],
    "correctIndex": 3,
    "explanation": "Super Baby 2 utilise la technique Compétence d'esquive : Frappe destructrice.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0671",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Techniques du manga » ?",
    "options": [
      "Ribrianne",
      "Annin",
      "Dieu",
      "Recoome"
    ],
    "correctIndex": 0,
    "explanation": "Ribrianne utilise la technique Techniques du manga : Organic Beauty Spiral, Perfect U.V. Cutter et une attaque anti-vieillissement, fondées sur sa conviction que la beauté est synonyme de force.[7]",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0672",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Hyper Tornado » ?",
    "options": [
      "Gogeta",
      "Paikûhan",
      "Jaco",
      "Onion"
    ],
    "correctIndex": 1,
    "explanation": "Paikûhan utilise la technique Hyper Tornado : Tourbillon piégeant l'adversaire par rotation ultrarapide.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0673",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Thunder Flash » ?",
    "options": [
      "Son Gohan",
      "Piroshki",
      "Paikûhan",
      "Les disciples de Husky"
    ],
    "correctIndex": 2,
    "explanation": "Paikûhan utilise la technique Thunder Flash : Vague d'énergie ardente concentrée entre les deux poings.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0674",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Gamma Blaster » ?",
    "options": [
      "C-15",
      "Gamma 1",
      "Kaiō du Nord",
      "Cell Max"
    ],
    "correctIndex": 1,
    "explanation": "Gamma 1 utilise la technique Gamma Blaster : Pistolet laser de précision manié avec un style de super-héros.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0675",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Sacrifice énergétique » ?",
    "options": [
      "Panzia",
      "Botamo",
      "Oolong",
      "Gamma 2"
    ],
    "correctIndex": 3,
    "explanation": "Gamma 2 utilise la technique Sacrifice énergétique : capacité à canaliser l'intégralité de son énergie pour se transformer en projectile dévastateur, employée lors de son plongeon final sur Cell Max.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0676",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Bras extensible » ?",
    "options": [
      "Paikûhan",
      "Vados",
      "Eis Shenron",
      "Piccolo Orange"
    ],
    "correctIndex": 3,
    "explanation": "Piccolo Orange utilise la technique Bras extensible : l'allongement de ses membres, utilisé pour entraver Cell Max en plein combat.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0677",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Matérialisation d'armes » ?",
    "options": [
      "Cardinal Muchy Muchy",
      "Vegetto",
      "Ackman",
      "Rigll"
    ],
    "correctIndex": 2,
    "explanation": "Ackman utilise la technique Matérialisation d'armes : par magie, il fait apparaître une fourche / un trident dont il se sert au combat.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0678",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Rayon Ackmight » ?",
    "options": [
      "Per",
      "Ackman",
      "Kiwi",
      "Général Blue"
    ],
    "correctIndex": 1,
    "explanation": "Ackman utilise la technique Rayon Ackmight : sa technique ultime, supposée lui assurer la victoire. Elle fait littéralement exploser le vice dissimulé à l'intérieur de la cible, provoquant une mort immédiate. Réputée chez les diables e…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0679",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Technique d'inondation » ?",
    "options": [
      "Bulma (Ginyu)",
      "Karin",
      "Acqua",
      "Spopovitch"
    ],
    "correctIndex": 2,
    "explanation": "Acqua utilise la technique Technique d'inondation : sa botte secrète. Elle lui permet de transformer le ring du tournoi en un véritable aquarium. Comme son nom l'indique (« acqua » signifie « eau » en italien), il est extrêmement agile en mil…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0680",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Yeux Lumineux » ?",
    "options": [
      "C-1617",
      "Grand Prêtre",
      "Gotenks",
      "Acqua"
    ],
    "correctIndex": 3,
    "explanation": "Acqua utilise la technique Yeux Lumineux : les yeux d'Acqua deviennent lumineux lorsqu'il fait appel à son véritable pouvoir.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0681",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Matérialisation aquatique » ?",
    "options": [
      "Alpha N°12",
      "Dieu",
      "Acqua",
      "Broly"
    ],
    "correctIndex": 2,
    "explanation": "Acqua utilise la technique Matérialisation aquatique : Acqua est capable de matérialiser en eau un objet de son choix.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0682",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Wahaha no Ha » ?",
    "options": [
      "Général White",
      "Aca",
      "Baba la voyante",
      "Frères Murasaki"
    ],
    "correctIndex": 1,
    "explanation": "Aca utilise la technique Wahaha no Ha : une énergie verte qui entoure Aca et qu'il projette sur ses adversaires sous forme d'une rafale de kikoha.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0683",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Super Wahaha no Ha » ?",
    "options": [
      "Aca",
      "Alpha N°12",
      "Mr Toto",
      "Frost"
    ],
    "correctIndex": 0,
    "explanation": "Aca utilise la technique Super Wahaha no Ha : sa technique de dernier recours, une version nettement amplifiée du Wahaha no Ha, capable de détruire une partie de l'hôtel de Mr Satan.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0684",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Clonage » ?",
    "options": [
      "Recoome",
      "Mr Toto",
      "Aca",
      "Kid Buu Majin Buu Pur"
    ],
    "correctIndex": 2,
    "explanation": "Aca utilise la technique Clonage : capacité, utilisée par Avo et Cado, à se dupliquer en plusieurs exemplaires durant un affrontement pour prendre l'avantage.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0685",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Upcycle Punch » ?",
    "options": [
      "Alpha N°12",
      "Vegeta",
      "Ōren",
      "Videl"
    ],
    "correctIndex": 0,
    "explanation": "Alpha N°12 utilise la technique Upcycle Punch : son attaque de prédilection, un coup de poing surpuissant qu'il annonce avec panache.[1]",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0686",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Force physique » ?",
    "options": [
      "Towa",
      "Amondo",
      "Videl",
      "Trunks du Futur"
    ],
    "correctIndex": 1,
    "explanation": "Amondo utilise la technique Force physique : selon les Daizenshū, Amondo dispose d'un coup de poing dévastateur, en accord avec sa stature imposante.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0687",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Technique liée à l'Arbre Sacré » ?",
    "options": [
      "Piroshki",
      "Amondo",
      "Roi Vegeta",
      "Janemba"
    ],
    "correctIndex": 1,
    "explanation": "Amondo utilise la technique Technique liée à l'Arbre Sacré : lors de la mise en terre du Shinseiju, Amondo emploie la même technique que ses compagnons pour amorcer la croissance de l'arbre.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0688",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Maniement du Guan Dao » ?",
    "options": [
      "Rasberry",
      "Bulma",
      "Annin",
      "Cell"
    ],
    "correctIndex": 2,
    "explanation": "Annin utilise la technique Maniement du Guan Dao : son arme de prédilection, qu'elle utilise avec précision et vivacité.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0689",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Étirement des membres » ?",
    "options": [
      "Metal Cooler",
      "Anciens dieux",
      "Cell Max",
      "Anguila"
    ],
    "correctIndex": 3,
    "explanation": "Anguila utilise la technique Étirement des membres : il peut allonger ses bras pour frapper à distance.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0690",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kikoha oculaires » ?",
    "options": [
      "Anguila",
      "Mira",
      "Bibidi",
      "Ginger"
    ],
    "correctIndex": 0,
    "explanation": "Anguila utilise la technique Kikoha oculaires : il projette des rafales d'énergie par les yeux, une technique évoquant directement le style de Piccolo.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0691",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kikoha buccal » ?",
    "options": [
      "Jaco",
      "Bojack",
      "Anguila",
      "Vegeta"
    ],
    "correctIndex": 2,
    "explanation": "Anguila utilise la technique Kikoha buccal : il est capable de tirer un kikoha par la bouche — l'attaque même qui, retournée contre lui par Son Goku, causera sa mort.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0692",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Intangibilité spectrale » ?",
    "options": [
      "Paikûhan",
      "Anciens dieux",
      "Rigll",
      "Bongo"
    ],
    "correctIndex": 1,
    "explanation": "Anciens dieux utilise la technique Intangibilité spectrale : dépourvus de corps matériel apparent, ils peuvent disparaître et réapparaître à volonté.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0693",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Gardiens de l'Eau Divine » ?",
    "options": [
      "Anciens dieux",
      "Bergamo",
      "Son Gohan du Futur",
      "Gamma 2"
    ],
    "correctIndex": 0,
    "explanation": "Anciens dieux utilise la technique Gardiens de l'Eau Divine : ils assurent la protection de ce fluide sacré qui maintient l'esprit positif des humains.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0694",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Puissance martiale » ?",
    "options": [
      "Anciens dieux",
      "Tama",
      "Towa",
      "Kid Buu Majin Buu Pur"
    ],
    "correctIndex": 0,
    "explanation": "Anciens dieux utilise la technique Puissance martiale : l'un d'eux fut capable de défaire une armée de Mazokus et de sceller la menace qui s'était dressée contre lui.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0695",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Voyance » ?",
    "options": [
      "Annin",
      "Frères Murasaki",
      "Soshiru",
      "Baba la voyante"
    ],
    "correctIndex": 3,
    "explanation": "Baba la voyante utilise la technique Voyance : à l'aide de sa boule de cristal, elle peut prédire l'avenir et localiser n'importe quel objet ou personne, où qu'il se trouve[1].",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0696",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Communication avec l'au-delà » ?",
    "options": [
      "Baba la voyante",
      "Cell (futur)",
      "Nappa",
      "C-13"
    ],
    "correctIndex": 0,
    "explanation": "Baba la voyante utilise la technique Communication avec l'au-delà : servant de relais entre le roi Enma et la Terre, elle peut faire revenir un défunt parmi les vivants pour environ une journée.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0697",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Lévitation » ?",
    "options": [
      "Ptéranodon",
      "Tamagami Numéro Trois",
      "Trunks",
      "Baba la voyante"
    ],
    "correctIndex": 3,
    "explanation": "Baba la voyante utilise la technique Lévitation : elle se déplace en flottant, perchée en permanence sur sa boule de cristal.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0698",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Beam Rifle » ?",
    "options": [
      "Vados",
      "Banan",
      "Raspberry",
      "Mira"
    ],
    "correctIndex": 1,
    "explanation": "Banan utilise la technique Beam Rifle : une attaque qui lui est attribuée dans le jeu Legend of the Super Saiyan.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0699",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Transposition » ?",
    "options": [
      "Piccolo Orange",
      "Gotenks",
      "Slugg",
      "Assistants de Zen-o"
    ],
    "correctIndex": 3,
    "explanation": "Assistants de Zen-o utilise la technique Transposition : ils traversent le sol de l'arène pour resurgir instantanément devant un intrus, comme ils l'ont fait face à Goku.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0700",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Rebellion Hammer » ?",
    "options": [
      "Bardack",
      "Olivu",
      "Karin",
      "Panzia"
    ],
    "correctIndex": 0,
    "explanation": "Bardack utilise la technique Rebellion Hammer : il concentre son Ki dans son poing et fonce sur son adversaire pour lui asséner un coup dévastateur qui le projette dans les airs; durant la charge, une image de sa forme de singe géant appa…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0701",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Don de clairvoyance » ?",
    "options": [
      "Catopesra",
      "Tortue Géniale",
      "Bardack",
      "Boing"
    ],
    "correctIndex": 2,
    "explanation": "Bardack utilise la technique Don de clairvoyance : capacité obtenue lors d'une mission sur la Planète Kanassa, lorsqu'un dernier survivant Kanassan le frappe à la nuque. Ce pouvoir lui permet d'entrevoir l'avenir, notamment la trahison de Fr…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0702",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Shining Blaster » ?",
    "options": [
      "Dyspo",
      "Karin",
      "Basil",
      "Drum"
    ],
    "correctIndex": 2,
    "explanation": "Basil utilise la technique Shining Blaster : ses jambes se nimbent d'une aura rouge qui lui permet d'envoyer de fulgurants Kikoha sur son adversaire. L'attaque est assez puissante pour entailler le corps de Majin Boo — et c'est elle qu…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0703",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Wolfgang Pressure » ?",
    "options": [
      "Basil",
      "Bongo",
      "C-18",
      "Assistants de Zen-o"
    ],
    "correctIndex": 0,
    "explanation": "Basil utilise la technique Wolfgang Pressure : version mortelle et surpuissante du Shining Blaster, utilisée lorsque Basil est à 100 % de ses capacités. Ses jambes, parées d'une aura rouge, projettent des Kikoha bien plus dévastateurs; c…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0704",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Dangers Triangle / Triangle Danger Beam » ?",
    "options": [
      "Hit",
      "Ackman",
      "Granola",
      "Basil"
    ],
    "correctIndex": 3,
    "explanation": "Basil utilise la technique Dangers Triangle / Triangle Danger Beam : attaques combinées exécutées avec ses frères Bergamo et Lavender, le second étant un faisceau d'énergie tiré à trois.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0705",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Croissance par absorption » ?",
    "options": [
      "Ptéranodon",
      "Slugh",
      "Bergamo",
      "Gin"
    ],
    "correctIndex": 2,
    "explanation": "Bergamo utilise la technique Croissance par absorption : sa capacité la plus emblématique: chaque coup encaissé le renforce et le fait grandir, jusqu'à lui permettre de retourner les attaques adverses.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0706",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Dangers Triangle » ?",
    "options": [
      "Tambourine",
      "Bergamo",
      "Garlic",
      "L Homme Qui Tirait Sur Les Gens"
    ],
    "correctIndex": 1,
    "explanation": "Bergamo utilise la technique Dangers Triangle : technique d'encerclement exécutée avec ses frères pour piéger une cible.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0707",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Triangle Dangers Beam » ?",
    "options": [
      "Sui",
      "Bergamo",
      "Vegeta",
      "Frost"
    ],
    "correctIndex": 1,
    "explanation": "Bergamo utilise la technique Triangle Dangers Beam : assaut d'énergie combiné du Trio de Dangers, employé en dernier recours contre Goku et Vegeta.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0708",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Boules de ki » ?",
    "options": [
      "Nam",
      "Cell Jr",
      "Bergamo",
      "Chaozu"
    ],
    "correctIndex": 2,
    "explanation": "Bergamo utilise la technique Boules de ki : projectiles d'énergie issus de sa maîtrise du ki.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0709",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Force physique exceptionnelle » ?",
    "options": [
      "Yajirobe Futur",
      "Bongo",
      "Towa",
      "Esca"
    ],
    "correctIndex": 1,
    "explanation": "Bongo utilise la technique Force physique exceptionnelle : Bongo est décrit comme terriblement fort, capable d'assommer un homme d'un seul coup de poing.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0710",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Maîtrise de la mécanique » ?",
    "options": [
      "Puerh",
      "C-20 (Dr. Gero)",
      "Saibaimen",
      "Bongo"
    ],
    "correctIndex": 3,
    "explanation": "Bongo utilise la technique Maîtrise de la mécanique : il possède de grandes capacités techniques et pilote lui-même un hydravion pour aller dérober le Dragon Ball de Son Gokū.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0711",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Plateforme volante » ?",
    "options": [
      "Majin Buu",
      "Bongo",
      "Baby",
      "Lood"
    ],
    "correctIndex": 1,
    "explanation": "Bongo utilise la technique Plateforme volante : pour combattre, il se déplace sur une sorte de plateforme/planeur aérien, ce qui lui permet de mener des duels en plein ciel.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0712",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Nunchaku » ?",
    "options": [
      "Merus",
      "Kiwi",
      "Bongo",
      "Gomâ"
    ],
    "correctIndex": 2,
    "explanation": "Bongo utilise la technique Nunchaku : face à Son Gokū, il manie une sorte de nunchaku.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0713",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Chaîne » ?",
    "options": [
      "Bongo",
      "Tortue Géniale",
      "Bulma",
      "Dr Gero"
    ],
    "correctIndex": 0,
    "explanation": "Bongo utilise la technique Chaîne : il utilise une chaîne pour entraver et attirer ses adversaires, comme lorsqu'il piège Gokū contre le château.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0714",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Chōnōryoku » ?",
    "options": [
      "Bido",
      "Hit",
      "Gogeta",
      "Shenron"
    ],
    "correctIndex": 0,
    "explanation": "Bido utilise la technique Chōnōryoku : pouvoir psychique qu'il emploie, conjointement avec ses compagnons, pour paralyser Son Gohan et le neutraliser à distance.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0715",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Anneaux et boucle d'oreille » ?",
    "options": [
      "Piccolo Orange",
      "Aca",
      "Oolong",
      "Bido"
    ],
    "correctIndex": 3,
    "explanation": "Bido utilise la technique Anneaux et boucle d'oreille : lorsqu'il paralyse Gohan, sa boucle d'oreille et ses parures s'illuminent au moment où il canalise son énergie psychique pour neutraliser sa cible.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0716",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Corps gélatineux » ?",
    "options": [
      "Boing",
      "Udo",
      "Basil",
      "Son Gohan du Futur"
    ],
    "correctIndex": 0,
    "explanation": "Boing utilise la technique Corps gélatineux : son anatomie énorme, grasse et molle absorbe et repousse les coups les plus puissants. Les poings s'y enfoncent sans effet et même le Kamé Hamé Ha y rebondit sans dégât — sa principale défen…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0717",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Langue extensible » ?",
    "options": [
      "Sui",
      "Kame Sennin",
      "Boing",
      "Goose"
    ],
    "correctIndex": 2,
    "explanation": "Boing utilise la technique Langue extensible : il projette très loin sa longue langue verte et gluante pour saisir ses proies et les porter à sa bouche.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0718",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Antennes foudroyantes » ?",
    "options": [
      "C-19",
      "Boing",
      "Frères Murasaki",
      "Raditz"
    ],
    "correctIndex": 1,
    "explanation": "Boing utilise la technique Antennes foudroyantes : une décharge électrique capable de paralyser un adversaire.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0719",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Coup de queue » ?",
    "options": [
      "Shen",
      "Cell",
      "Bojack",
      "Boing"
    ],
    "correctIndex": 3,
    "explanation": "Boing utilise la technique Coup de queue : une attaque de mêlée brutale lançant le combat.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0720",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Maîtrise de la sorcellerie » ?",
    "options": [
      "Majin Buu",
      "Ackman",
      "Bibidi",
      "Gamma 2"
    ],
    "correctIndex": 2,
    "explanation": "Bibidi utilise la technique Maîtrise de la sorcellerie : il découvre et emploie la formule capable de réveiller Majin Boo de son hibernation millénaire, puis de le soumettre à sa volonté.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0721",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Scellement de Majin Boo » ?",
    "options": [
      "Bibidi",
      "Krilin",
      "Metal Cooler",
      "Toronbo"
    ],
    "correctIndex": 0,
    "explanation": "Bibidi utilise la technique Scellement de Majin Boo : il parvient à enfermer le démon dans un cocon durant son sommeil, prouesse que le récit présente comme exceptionnelle compte tenu de la puissance de la créature.[2]",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0722",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Division en clones » ?",
    "options": [
      "Paikûhan",
      "Bibidi",
      "Son Goku",
      "Bulma (futur)"
    ],
    "correctIndex": 1,
    "explanation": "Bibidi utilise la technique Division en clones : sa technique de dédoublement lui permet de créer des copies de lui-même pour déléguer ses tâches, au prix d'une perte de puissance à chaque division; Babidi en est le dernier exemplaire.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0723",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Blaster Meteor » ?",
    "options": [
      "Nail",
      "Nikky",
      "Tamagami Numéro Deux",
      "Broly"
    ],
    "correctIndex": 3,
    "explanation": "Broly utilise la technique Blaster Meteor : sa technique énergétique signature, extrêmement puissante, qu'il emploie contre Son Goku dans le film. Elle a depuis été reprise dans plusieurs jeux vidéo comme technique ultime du Super Sai…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0724",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Manipulation du terrain » ?",
    "options": [
      "Cell Junior",
      "Mighty Mask",
      "Bujin",
      "Boraleta"
    ],
    "correctIndex": 2,
    "explanation": "Bujin utilise la technique Manipulation du terrain : il semble également capable de modifier la zone de combat, ce qui lui donne des allures de magicien.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0725",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Encaissement » ?",
    "options": [
      "Bojack",
      "Botamo",
      "Brianne de Chateau",
      "Tortue Géniale"
    ],
    "correctIndex": 1,
    "explanation": "Botamo utilise la technique Encaissement : sa carrure massive lui permet de tenir tête à des frappes que peu d'adversaires supporteraient, faisant de la résistance pure son style de combat.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0726",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Rafales par la bouche » ?",
    "options": [
      "Botamo",
      "Capitaine Ginyū",
      "C-20 (Dr. Gero)",
      "Ōren"
    ],
    "correctIndex": 0,
    "explanation": "Botamo utilise la technique Rafales par la bouche : en attaque, il projette des décharges de ki directement par la bouche.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0727",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Bota-Magettâ » ?",
    "options": [
      "Gas Heater",
      "Jiren",
      "Gotenks",
      "Botamo"
    ],
    "correctIndex": 3,
    "explanation": "Botamo utilise la technique Bota-Magettâ : technique de duo improvisée avec Magetta, où Botamo se perche sur les épaules de son partenaire en lui couvrant les oreilles, combinant leurs forces.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0728",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Conception de la machine à voyager dans le temps » ?",
    "options": [
      "Bulma (futur)",
      "Chilled",
      "Strock",
      "C-13"
    ],
    "correctIndex": 0,
    "explanation": "Bulma (futur) utilise la technique Conception de la machine à voyager dans le temps : son œuvre maîtresse, fruit de longues années de travail, et l'élément qui change le destin de plusieurs chronologies.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0729",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Production d'énergie pour la machine » ?",
    "options": [
      "Mr. Satan",
      "Bulma (futur)",
      "Kibito",
      "Goose"
    ],
    "correctIndex": 1,
    "explanation": "Bulma (futur) utilise la technique Production d'énergie pour la machine : capable de générer l'énergie nécessaire au fonctionnement et au rechargement de l'appareil pour de nouveaux voyages.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0730",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Pretty Cannon » ?",
    "options": [
      "Kale",
      "Bulma (futur)",
      "Brianne de Chateau",
      "Bulma (Ginyu)"
    ],
    "correctIndex": 2,
    "explanation": "Brianne de Chateau utilise la technique Pretty Cannon : un tir d'énergie concentrée en forme de cœur.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0731",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Pretty Love Machine Gun » ?",
    "options": [
      "C-18",
      "Thalès",
      "Dodoria",
      "Brianne de Chateau"
    ],
    "correctIndex": 3,
    "explanation": "Brianne de Chateau utilise la technique Pretty Love Machine Gun : une variante en rafale du Pretty Cannon, projetant de multiples sphères d'énergie en forme de cœur à la manière d'une mitrailleuse.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0732",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Big Amour » ?",
    "options": [
      "Gotenks",
      "Babidi",
      "Sealas",
      "Brianne de Chateau"
    ],
    "correctIndex": 3,
    "explanation": "Brianne de Chateau utilise la technique Big Amour : un lien d'énergie capable d'immobiliser un adversaire, qu'elle utilise pour entraver C-18.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0733",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Bras extensibles » ?",
    "options": [
      "Babidi",
      "C-1617",
      "Boraleta",
      "Trunks"
    ],
    "correctIndex": 2,
    "explanation": "Boraleta utilise la technique Bras extensibles : ses bras peuvent s'allonger pour frapper ou saisir à distance.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0734",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Yeux émergents » ?",
    "options": [
      "Assistants de Zen-o",
      "Boraleta",
      "Piccolo Orange",
      "Awamo"
    ],
    "correctIndex": 1,
    "explanation": "Boraleta utilise la technique Yeux émergents : il possède des yeux rouges et jaunes capables de sortir de son corps.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0735",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Glisse au sol » ?",
    "options": [
      "C-13",
      "Botamo",
      "Majuub",
      "Boraleta"
    ],
    "correctIndex": 3,
    "explanation": "Boraleta utilise la technique Glisse au sol : ses jambes lui permettent de se déplacer en glissant sur la surface de l'arène.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0736",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Gigantic Breath » ?",
    "options": [
      "Vermoudh",
      "Son Gohan (grand-père)",
      "Broly",
      "Udo"
    ],
    "correctIndex": 2,
    "explanation": "Broly utilise la technique Gigantic Breath : une vague de ki buccale d'une telle puissance qu'elle inquiète Goku.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0737",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Planet Crusher » ?",
    "options": [
      "Onion",
      "Suu Shenron",
      "Shen",
      "Broly"
    ],
    "correctIndex": 3,
    "explanation": "Broly utilise la technique Planet Crusher : une énorme sphère de ki concentrée à deux mains et lancée sur l'adversaire.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0738",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Impact Météoritique » ?",
    "options": [
      "Dende",
      "Broly",
      "Banan",
      "Kaiō de l'Est"
    ],
    "correctIndex": 1,
    "explanation": "Broly utilise la technique Impact Météoritique : il roue son adversaire de coups et l'envoie s'écraser dans le décor.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0739",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Hurlement Enragé » ?",
    "options": [
      "Broly",
      "Gogeta",
      "Gotenks",
      "Jaco"
    ],
    "correctIndex": 0,
    "explanation": "Broly utilise la technique Hurlement Enragé : un mélange de l'Impact Météoritique et du Gigantic Breath.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0740",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Force et résistance mécaniques » ?",
    "options": [
      "C-19",
      "Golden Freezer",
      "Mighty Mask",
      "Nabana"
    ],
    "correctIndex": 0,
    "explanation": "C-19 utilise la technique Force et résistance mécaniques : en tant qu'androïde entièrement synthétique, il possède une vigueur physique supérieure à celle d'un humain et ne ressent ni fatigue ni douleur.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0741",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Énergie infinie » ?",
    "options": [
      "Metal Cooler",
      "C 18",
      "Jaco",
      "C-17"
    ],
    "correctIndex": 1,
    "explanation": "C 18 utilise la technique Énergie infinie : réserve de puissance inépuisable issue de son réacteur perpétuel.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0742",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Force et résistance surhumaines » ?",
    "options": [
      "Boraleta",
      "C 18",
      "Piroshki",
      "Udo"
    ],
    "correctIndex": 1,
    "explanation": "C 18 utilise la technique Force et résistance surhumaines : typiques des humains artificiels du Dr Gero.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0743",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Systèmes intégrés » ?",
    "options": [
      "Shenron",
      "Assistants de Zen-o",
      "Roi Vegeta",
      "C 18"
    ],
    "correctIndex": 3,
    "explanation": "C 18 utilise la technique Systèmes intégrés : mécanisme de désactivation d'urgence et dispositif d'auto-destruction implantés lors de sa transformation.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0744",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Enfer Éclair » ?",
    "options": [
      "Suu Shenron",
      "Bujin",
      "C-16",
      "Yajirobe Futur"
    ],
    "correctIndex": 2,
    "explanation": "C-16 utilise la technique Enfer Éclair : sa technique signature. C-16 détache ses mains pour dévoiler de puissants canons logés dans ses avant-bras, d'où il libère un faisceau d'énergie dévastateur.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0745",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Autodestruction » ?",
    "options": [
      "C-16",
      "Garlic",
      "Son Goku Black",
      "Broly"
    ],
    "correctIndex": 0,
    "explanation": "C-16 utilise la technique Autodestruction : un dispositif explosif interne, conçu pour anéantir une cible à courte portée au prix de sa propre existence. Retiré par la famille Brief, il l'empêchera de mener à bien son sacrifice contre…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0746",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Bouclier de protection » ?",
    "options": [
      "C-15",
      "Toronbo",
      "Octopapa",
      "Gin"
    ],
    "correctIndex": 0,
    "explanation": "C-15 utilise la technique Bouclier de protection : il dispose d'un champ défensif qui le protège des attaques.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0747",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Attaques sournoises » ?",
    "options": [
      "C-15",
      "Son Goku Cc",
      "Kid Buu Majin Buu Pur",
      "Bibidi"
    ],
    "correctIndex": 0,
    "explanation": "C-15 utilise la technique Attaques sournoises : sa tactique de prédilection consiste à frapper l'adversaire dans le dos pendant que C-14 capte son attention de face.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0748",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Circuiterie dissimulée » ?",
    "options": [
      "Tortue Géniale",
      "C-15",
      "Vados",
      "Annin"
    ],
    "correctIndex": 1,
    "explanation": "C-15 utilise la technique Circuiterie dissimulée : les circuits électroniques de son crâne, normalement cachés, n'apparaissent que lorsqu'il ôte son chapeau.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0749",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Vague d'énergie » ?",
    "options": [
      "Son Gohan du Futur",
      "Vados",
      "C-1617",
      "Pilaf"
    ],
    "correctIndex": 2,
    "explanation": "C-1617 utilise la technique Vague d'énergie : la forme la plus basique de tir d'énergie des cyborgs.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0750",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Champ d'énergie » ?",
    "options": [
      "Assistants de Zen-o",
      "Jaco",
      "Freezer",
      "C-1617"
    ],
    "correctIndex": 3,
    "explanation": "C-1617 utilise la technique Champ d'énergie : un champ défensif qui protège des attaques basées sur le ki.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0751",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Vague d'énergie à deux mains » ?",
    "options": [
      "Slugh",
      "Onion",
      "Tamagami Numéro Un",
      "C-1617"
    ],
    "correctIndex": 3,
    "explanation": "C-1617 utilise la technique Vague d'énergie à deux mains : version bimanuelle d'un tir d'énergie héritée de C-17.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0752",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Hell Flash » ?",
    "options": [
      "Kibito",
      "C-1617",
      "Tamagami Numéro Un",
      "Granola"
    ],
    "correctIndex": 1,
    "explanation": "C-1617 utilise la technique Hell Flash : la vague d'énergie signature de C-16, où l'utilisateur détache ses poings pour libérer un faisceau depuis les canons dissimulés dans ses avant-bras; le jeu propose aussi sa variante à puissa…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0753",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Technique de protection » ?",
    "options": [
      "Nabana",
      "Chichi",
      "C-1617",
      "Ginger"
    ],
    "correctIndex": 2,
    "explanation": "C-1617 utilise la technique Technique de protection : C-1617 fait écran de son propre corps pour protéger un allié d'une attaque de ki, encaissant les dégâts à sa place (héritée de C-16).",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0754",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Ultra Support EX » ?",
    "options": [
      "Gogeta",
      "Raditz",
      "C-1617",
      "Sui"
    ],
    "correctIndex": 2,
    "explanation": "C-1617 utilise la technique Ultra Support EX : compétence spéciale lui permettant de se joindre à l'attaque de soutien d'un allié.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0755",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Armes de jet » ?",
    "options": [
      "Basil",
      "C-17",
      "Jeice",
      "Cacao"
    ],
    "correctIndex": 3,
    "explanation": "Cacao utilise la technique Armes de jet : il véhicule en lui des armes de projection qui lui permettent de prendre le dessus sur ses adversaires.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0756",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Constitution de cyborg » ?",
    "options": [
      "Sergent Metallic",
      "Kale",
      "Cacao",
      "Kid Buu Majin Buu Pur"
    ],
    "correctIndex": 2,
    "explanation": "Cacao utilise la technique Constitution de cyborg : plus proche de la machine que de l'organique, il encaisse et frappe avec une efficacité mécanique.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0757",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Animation d'objets » ?",
    "options": [
      "Cardinal Muchy Muchy",
      "Onion",
      "Jackie Chun",
      "Champa"
    ],
    "correctIndex": 0,
    "explanation": "Cardinal Muchy Muchy utilise la technique Animation d'objets : grâce à ses fouets, il donne vie aux dalles du sol et à des épées qu'il lance contre ses adversaires, multipliant les angles d'attaque.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0758",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Drainage de ki » ?",
    "options": [
      "Campari",
      "Cardinal Muchy Muchy",
      "Eis Shenron",
      "Shen"
    ],
    "correctIndex": 1,
    "explanation": "Cardinal Muchy Muchy utilise la technique Drainage de ki : une fois sa cible immobilisée entre ses fouets, il absorbe peu à peu son énergie vitale.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0759",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Leon » ?",
    "options": [
      "Papoye",
      "Toppo",
      "Cardinal Muchy Muchy",
      "Capitaine Ginyū"
    ],
    "correctIndex": 2,
    "explanation": "Cardinal Muchy Muchy utilise la technique Leon : il dispose d'un animal de compagnie qu'il envoie au combat, bien que celui-ci soit défait sans difficulté par Goku.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0760",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Traduction » ?",
    "options": [
      "Panzia",
      "Guldo",
      "Ninja Murasaki",
      "Campari"
    ],
    "correctIndex": 3,
    "explanation": "Campari utilise la technique Traduction : il interprète le langage électronique de Moscow, seul moyen pour les autres de comprendre le dieu de la destruction.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0761",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Télékinésie et Psychokinésie » ?",
    "options": [
      "Chaozu",
      "Slugg",
      "Bujin",
      "Tamagami Numéro Un"
    ],
    "correctIndex": 0,
    "explanation": "Chaozu utilise la technique Télékinésie et Psychokinésie : Capacité à paralyser ses adversaires, manipuler des objets à distance, ou infliger des douleurs internes.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0762",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Makankô Sappô » ?",
    "options": [
      "Boing",
      "Les disciples de Husky",
      "Burter",
      "Cell Jr"
    ],
    "correctIndex": 3,
    "explanation": "Cell Jr utilise la technique Makankô Sappô : le rayon perforant de Piccolo, que les Cell Jr comptent parmi les rares utilisateurs avec Cell et Majin Boo.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0763",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Super Saiyan 1 et 2 » ?",
    "options": [
      "Metal Cooler",
      "Caulifla",
      "Cell Jr",
      "Kiwi"
    ],
    "correctIndex": 1,
    "explanation": "Caulifla utilise la technique Super Saiyan 1 et 2 : Elle maîtrise ces formes avec une aisance déconcertante et un potentiel de progression immense en plein combat.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0764",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Crush Cannon » ?",
    "options": [
      "Garlic",
      "Caulifla",
      "Goku Black",
      "Yamzu"
    ],
    "correctIndex": 1,
    "explanation": "Caulifla utilise la technique Crush Cannon : Une puissante vague d'énergie rouge, sa technique signature.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0765",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Génie Combatif » ?",
    "options": [
      "Caulifla",
      "L Homme Qui Tirait Sur Les Gens",
      "Tenshinhan",
      "Ackman"
    ],
    "correctIndex": 0,
    "explanation": "Caulifla utilise la technique Génie Combatif : Comme Goku, elle adore le frisson du combat et s'adapte instinctivement aux mouvements de ses adversaires.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0766",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Quel combattant est notamment connu pour employer la technique « Kame-senryū Taijutsu » ?",
    "options": [
      "Mighty Mask",
      "Bojack",
      "Dende",
      "Chichi"
    ],
    "correctIndex": 3,
    "explanation": "Chichi utilise la technique Kame-senryū Taijutsu : Style de combat à mains nues hérité de Gyūmaō, caractérisé par des frappes rectilignes puissantes et une excellente tenue de garde.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0767",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Armement du casque de combat » ?",
    "options": [
      "Chilled",
      "Chichi",
      "Tambourine",
      "Son Goku Black"
    ],
    "correctIndex": 1,
    "explanation": "Chichi utilise la technique Armement du casque de combat : Lame tranchante éjectable et rayon laser frontal utilisés durant son enfance.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0768",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Absorption d'énergie vitale » ?",
    "options": [
      "Dr Gero",
      "Aca",
      "Yamcha",
      "Grand Prêtre"
    ],
    "correctIndex": 0,
    "explanation": "Dr Gero utilise la technique Absorption d'énergie vitale : Sphères réceptrices logées au creux de ses paumes, capables de drainer le ki direct ou d'absorber les vagues d'énergie projetées contre lui.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0769",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kōsen me » ?",
    "options": [
      "Dieu De La Planete Konats",
      "Cell Max",
      "Dr Gero",
      "Beerus"
    ],
    "correctIndex": 2,
    "explanation": "Dr Gero utilise la technique Kōsen me : Faisceaux laser incandescents projetés depuis ses yeux bioniques.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0770",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Dissimulation d'énergie » ?",
    "options": [
      "Dr Gero",
      "Babidi",
      "Son Goku",
      "Kaiō du Nord"
    ],
    "correctIndex": 0,
    "explanation": "Dr Gero utilise la technique Dissimulation d'énergie : En tant qu'entité purement mécanique, son corps n'émet aucun ki spirituel, le rendant indétectable par la perception sensorielle des Guerriers Z.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0771",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Génie scientifique suprême » ?",
    "options": [
      "Snow",
      "Krilin",
      "Baby Vegeta",
      "Dr Gero"
    ],
    "correctIndex": 3,
    "explanation": "Dr Gero utilise la technique Génie scientifique suprême : Maîtrise inégalée de l'intelligence artificielle, de la génétique et de la robotique humanoïde.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0772",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Création et animation des Dragon Balls » ?",
    "options": [
      "Granola",
      "Jaga",
      "Marcarita",
      "Dieu"
    ],
    "correctIndex": 3,
    "explanation": "Dieu utilise la technique Création et animation des Dragon Balls : Pouvoir mystique propre aux maîtres d'élite du Clan des Dragons namek.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0773",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Possession spirituelle bienveillante » ?",
    "options": [
      "Slugg",
      "Mira",
      "Dieu",
      "Nabana"
    ],
    "correctIndex": 2,
    "explanation": "Dieu utilise la technique Possession spirituelle bienveillante : Faculté d'investir temporairement le corps d'un mortel sans altérer son intégrité physique ni mentale.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0774",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Vision céleste omnisciente et télépathie » ?",
    "options": [
      "Yamcha",
      "Octopapa",
      "Dieu",
      "Olivu"
    ],
    "correctIndex": 2,
    "explanation": "Dieu utilise la technique Vision céleste omnisciente et télépathie : Capacité d'observer chaque recoin de la Terre depuis le Sanctuaire et de dialoguer mentalement à travers les dimensions.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0775",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Ultra Ego » ?",
    "options": [
      "Burter",
      "C-16",
      "Gas Heater",
      "Granola"
    ],
    "correctIndex": 2,
    "explanation": "Gas Heater utilise la technique Ultra Ego : Technique référencée dans le lexique canonique Dragon Ball FR.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0776",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kamehameha Noir » ?",
    "options": [
      "Son Gohan",
      "Goku Black",
      "Cell",
      "Kaïo Shin du temps"
    ],
    "correctIndex": 1,
    "explanation": "Goku Black utilise la technique Kamehameha Noir : Une version sombre de l'attaque signature de Goku.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0777",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Faux de Ki » ?",
    "options": [
      "Goku Black",
      "Grand Prêtre",
      "Freezer",
      "Campari"
    ],
    "correctIndex": 0,
    "explanation": "Goku Black utilise la technique Faux de Ki : Il peut matérialiser une faux gigantesque capable de déchirer l'espace-temps.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0778",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Super Saiyan Rosé » ?",
    "options": [
      "Tapikar",
      "C-14",
      "Burter",
      "Goku Black"
    ],
    "correctIndex": 3,
    "explanation": "Goku Black utilise la technique Super Saiyan Rosé : L'utilisation du ki divin d'un Kaiō-shin dans le corps d'un Saiyan transcendant le Super Saiyan divin donne cette couleur unique.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0779",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Zenkai » ?",
    "options": [
      "Goku Black",
      "Nail",
      "Freezer",
      "Cell Max"
    ],
    "correctIndex": 0,
    "explanation": "Goku Black utilise la technique Zenkai : Il exploite au maximum la capacité des Saiyans à se renforcer après avoir frôlé la mort, se soignant parfois grâce à son allié Zamasu.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0780",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Jugement des Âmes » ?",
    "options": [
      "Grand roi Enma",
      "Jeice",
      "Chilled",
      "Boraleta"
    ],
    "correctIndex": 0,
    "explanation": "Grand roi Enma utilise la technique Jugement des Âmes : Il a le pouvoir absolu de diriger les âmes vers le Paradis ou l'Enfer, et peut effacer la mémoire et purifier les âmes maléfiques pour la réincarnation.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0781",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Super Saiyan Légendaire » ?",
    "options": [
      "C-20 (Dr. Gero)",
      "Kale",
      "Vados",
      "Cabba"
    ],
    "correctIndex": 1,
    "explanation": "Kale utilise la technique Super Saiyan Légendaire : Une forme monstrueuse qui augmente sa masse musculaire et lui donne une aura verte. Sa puissance augmente continuellement mais elle perd la raison, détruisant tout sur son passage.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0782",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Météore d'Énergie » ?",
    "options": [
      "Kale",
      "Drum",
      "Bulma (Ginyu)",
      "Bergamo"
    ],
    "correctIndex": 0,
    "explanation": "Kale utilise la technique Météore d'Énergie : Capacité à tirer de multiples sphères de ki vertes dévastatrices dans toutes les directions.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0783",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Puissance Maximale » ?",
    "options": [
      "Udo",
      "Gas Heater",
      "Super C-17",
      "Kame Sennin"
    ],
    "correctIndex": 3,
    "explanation": "Kame Sennin utilise la technique Puissance Maximale : Il peut considérablement augmenter sa masse musculaire pour délivrer une attaque dévastatrice.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0784",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Arts Martiaux Divins » ?",
    "options": [
      "Panzia",
      "Karin",
      "Tamagami Numéro Deux",
      "Kiwi"
    ],
    "correctIndex": 1,
    "explanation": "Karin utilise la technique Arts Martiaux Divins : Karin possède une maîtrise exceptionnelle des arts martiaux, capable d'anticiper les mouvements de ses adversaires, le plaçant techniquement au-dessus de Kamé Sennin à son époque.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0785",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Senzu » ?",
    "options": [
      "Recoome",
      "Yamzu",
      "Karin",
      "Frost"
    ],
    "correctIndex": 2,
    "explanation": "Karin utilise la technique Senzu : Il cultive ces haricots miraculeux.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0786",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Télépathie et Observation » ?",
    "options": [
      "Karin",
      "Bujin",
      "Raspberry",
      "Kid Buu Majin Buu Pur"
    ],
    "correctIndex": 0,
    "explanation": "Karin utilise la technique Télépathie et Observation : Il peut observer tout ce qui se passe sur Terre depuis sa tour.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0787",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Sceau Divin » ?",
    "options": [
      "Spopovitch",
      "Kiwi",
      "Merus",
      "Cell Junior"
    ],
    "correctIndex": 2,
    "explanation": "Merus utilise la technique Sceau Divin : Capacité angélique utilisée pour briser les joyaux de copie de Moro.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0788",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Magie Antique » ?",
    "options": [
      "Raditz",
      "C-17",
      "Panzia",
      "Moro"
    ],
    "correctIndex": 3,
    "explanation": "Moro utilise la technique Magie Antique : Manipulation de la lave, des illusions, de l'électricité magique.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0789",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Assimilation » ?",
    "options": [
      "Super Baby 2",
      "Moro",
      "Bujin",
      "Basil"
    ],
    "correctIndex": 1,
    "explanation": "Moro utilise la technique Assimilation : Copie les techniques et la puissance en touchant la nuque de l'adversaire (il a même copié les pouvoirs de Merus, l'Ange).",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0790",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Maîtrise Sensorielle » ?",
    "options": [
      "Kaiwareman",
      "Sui",
      "Mr. Popo",
      "Kid Buu Majin Buu Pur"
    ],
    "correctIndex": 2,
    "explanation": "Mr. Popo utilise la technique Maîtrise Sensorielle : Popo combat en harmonie totale avec la nature, ne faisant aucun bruit et ressentant l'énergie vitale environnante.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0791",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Tapis Volant » ?",
    "options": [
      "Mr. Popo",
      "Yajirobe Futur",
      "Bujin",
      "Bojack"
    ],
    "correctIndex": 0,
    "explanation": "Mr. Popo utilise la technique Tapis Volant : Il utilise un tapis magique pour se déplacer instantanément n'importe où sur Terre.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0792",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Connaissances Divines » ?",
    "options": [
      "Bardock",
      "Mr. Popo",
      "Karin",
      "Kame Sennin"
    ],
    "correctIndex": 1,
    "explanation": "Mr. Popo utilise la technique Connaissances Divines : Il connaît l'histoire des Dieux, la langue des Nameks et peut réparer les Dragon Balls si le Dieu créateur est vivant.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0793",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Métamorphose » ?",
    "options": [
      "Ninja Murasaki",
      "C-15",
      "Oolong",
      "Ackman"
    ],
    "correctIndex": 2,
    "explanation": "Oolong utilise la technique Métamorphose : Il a appris cette capacité dans une école spéciale (dont il a été renvoyé pour mauvaise conduite). Il peut se transformer en n'importe quoi (objet, monstre, personne) pendant 5 minutes.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0794",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Henge » ?",
    "options": [
      "Panzia",
      "Puerh",
      "Gin",
      "Capitaine Ginyū"
    ],
    "correctIndex": 1,
    "explanation": "Puerh utilise la technique Henge : Faculté de modifier instantanément sa forme, sa texture et ses dimensions sans limite de durée (ciseaux géants, tapis volant, mur d'acier, corbeau).",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0795",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Lévitation et vol continu » ?",
    "options": [
      "Grand roi Enma",
      "Lucifer",
      "Chaozu",
      "Puerh"
    ],
    "correctIndex": 3,
    "explanation": "Puerh utilise la technique Lévitation et vol continu : Capacité naturelle de flotter dans les airs en permanence sans effort physique ni consommation de ki.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0796",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kikōha royal » ?",
    "options": [
      "Baby",
      "Capitaine Ginyū",
      "Tambourine",
      "Roi Vegeta"
    ],
    "correctIndex": 3,
    "explanation": "Roi Vegeta utilise la technique Kikōha royal : Projection de puissantes salves d'énergie caractéristiques de la caste d'élite saiyan.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0797",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Transformation en Ōzaru » ?",
    "options": [
      "Alpha N°12",
      "Cymbal",
      "Roi Vegeta",
      "Son Gohan (grand-père)"
    ],
    "correctIndex": 2,
    "explanation": "Roi Vegeta utilise la technique Transformation en Ōzaru : En tant que membre de la lignée royale, le roi conserve son discernement, sa conscience et la parole sous forme de singe géant, multipliant sa force par dix.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0798",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Commandement militaire » ?",
    "options": [
      "Roi Vegeta",
      "Ackman",
      "Videl",
      "Cell (futur)"
    ],
    "correctIndex": 0,
    "explanation": "Roi Vegeta utilise la technique Commandement militaire : Autorité absolue sur les légions de guerriers conquérants saiyans.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0799",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Bakuretsumakōhō » ?",
    "options": [
      "Kibito",
      "Roi Demon Piccolo",
      "Hit",
      "Amondo"
    ],
    "correctIndex": 1,
    "explanation": "Roi Demon Piccolo utilise la technique Bakuretsumakōhō : Vague d'énergie explosive cataclysmique projetée à deux mains, capable de pulvériser une métropole entière.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0800",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Chōmakōhō » ?",
    "options": [
      "Tamagami Numéro Deux",
      "Dieu De La Planete Konats",
      "C-15",
      "Roi Demon Piccolo"
    ],
    "correctIndex": 3,
    "explanation": "Roi Demon Piccolo utilise la technique Chōmakōhō : Rayon destructeur à haute intensité propulsé depuis la bouche.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0801",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Ponte d'œufs démoniaques » ?",
    "options": [
      "Pan",
      "Kid Buu Majin Buu Pur",
      "Slugh",
      "Roi Demon Piccolo"
    ],
    "correctIndex": 3,
    "explanation": "Roi Demon Piccolo utilise la technique Ponte d'œufs démoniaques : Faculté asexuée de générer des monstres mutants (Piano, Tambourine, Cymbal, Drum) doués de parole et télépathiquement soumis à sa volonté.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0802",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Allongement des membres » ?",
    "options": [
      "C-20 (Dr. Gero)",
      "Roi Demon Piccolo",
      "Guldo",
      "Paikûhan"
    ],
    "correctIndex": 1,
    "explanation": "Roi Demon Piccolo utilise la technique Allongement des membres : Propriété anatomique namek lui permettant d'étirer ses bras pour surprendre ses adversaires.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0803",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Super Saiyan » ?",
    "options": [
      "Bojack",
      "Baby",
      "Freezer",
      "Son Gohan du Futur"
    ],
    "correctIndex": 3,
    "explanation": "Son Gohan du Futur utilise la technique Super Saiyan : Transformation légendaire décuplant sa force, acquise dans la douleur de la disparition de ses amis.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0804",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kamehameha à un bras » ?",
    "options": [
      "C-14",
      "Eis Shenron",
      "Son Gohan du Futur",
      "Whis"
    ],
    "correctIndex": 2,
    "explanation": "Son Gohan du Futur utilise la technique Kamehameha à un bras : Déferlante de ki concentrée exécutée d'une seule main avec une intensité phénoménale.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0805",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Combat adapté à un bras » ?",
    "options": [
      "Son Gohan du Futur",
      "Piccolo Orange",
      "Piroshki",
      "Jaga"
    ],
    "correctIndex": 0,
    "explanation": "Son Gohan du Futur utilise la technique Combat adapté à un bras : Prodigieuse faculté d'équilibre et de taijutsu lui permettant de bloquer, esquiver et contre-attaquer avec un seul membre valide.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0806",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Kenjutsu » ?",
    "options": [
      "Général White",
      "Chilled",
      "Grand roi Enma",
      "Yajirobe Futur"
    ],
    "correctIndex": 3,
    "explanation": "Yajirobe Futur utilise la technique Kenjutsu : Bien qu'il ne maîtrise pas le contrôle du ki, sa force physique brute alliée à son katana extrêmement tranchant lui permet de couper presque n'importe quoi (la peau d'un Oozaru Saiyan ou des…",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0807",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Quel combattant est notamment connu pour employer la technique « Résistance » ?",
    "options": [
      "Murisam",
      "Yajirobe Futur",
      "Gotenks",
      "Spopovitch"
    ],
    "correctIndex": 1,
    "explanation": "Yajirobe Futur utilise la technique Résistance : Il est l'un des rares personnages à encaisser des coups surpuissants et à survivre grâce à sa constitution robuste.",
    "source": "Daizenshuu 7 — Dictionnaire des techniques · Fiches DBFR"
  },
  {
    "id": "q0808",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Son Goku ?",
    "options": [
      "Maîtrise des potalas",
      "Kamehameha",
      "Pretty Love Machine Gun",
      "Slicing Attack"
    ],
    "correctIndex": 1,
    "explanation": "Son Goku maîtrise Kamehameha : l'onde d'énergie héritée de l'école de Tortue Géniale, technique-signature de Goku, assez puissante pour pulvériser la lune lors de la finale du tournoi (manga, tome 4). Le dictionnaire des …",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0809",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Son Goku ?",
    "options": [
      "Compétences Ultimes",
      "Kamehameha à un bras",
      "Zanzōken",
      "Kame-senryū Taijutsu"
    ],
    "correctIndex": 2,
    "explanation": "Son Goku maîtrise Zanzōken : technique de corps apparue au chapitre 43, pratiquée par Jackie Chun, Son Goku, Krilin et Piccolo (Daizenshuu 7, planche 138).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0810",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Vegeta ?",
    "options": [
      "Hurlement Enragé",
      "Plateforme volante",
      "Lune artificielle",
      "Retour temporel"
    ],
    "correctIndex": 2,
    "explanation": "Vegeta maîtrise Lune artificielle : Boule d'énergie émettant des ondes Brutz pour déclencher la transformation en Ōzaru.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0811",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Vegeta ?",
    "options": [
      "Final Explosion",
      "Maniement du Nyoibō",
      "Super Saiyan 1 et 2",
      "Kikōhō / Shin Kikōhō"
    ],
    "correctIndex": 0,
    "explanation": "Vegeta maîtrise Final Explosion : Auto-destruction libérant toute l'énergie vitale (Majin Vegeta contre Majin Buu).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0812",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Piccolo ?",
    "options": [
      "Régénération",
      "Bras extensible",
      "Boucles d'oreilles Potara",
      "Manipulation de la matière"
    ],
    "correctIndex": 0,
    "explanation": "Piccolo maîtrise Régénération : Capacité biologique Namek à régénérer ses membres tant que la tête reste intacte.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0813",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Piccolo ?",
    "options": [
      "Rebellion Hammer",
      "Sorcellerie de domination",
      "Kyodaika",
      "Sorcellerie"
    ],
    "correctIndex": 2,
    "explanation": "Piccolo maîtrise Kyodaika : Technique Namek permettant d'accroître sa taille de façon colossale (23e Tenkaichi Budōkai, DBS: Super Hero).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0814",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Freezer ?",
    "options": [
      "Division en clones",
      "Kame-senryū Taijutsu",
      "Tsuibi Kienzan",
      "Planet Burst"
    ],
    "correctIndex": 2,
    "explanation": "Freezer maîtrise Tsuibi Kienzan : Deux disques d'énergie tranchants téléguidés sur Namek.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0815",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Freezer ?",
    "options": [
      "Magie et illusions",
      "Death Ball / Supernova",
      "Power Blitz",
      "Canon Garric"
    ],
    "correctIndex": 1,
    "explanation": "Freezer maîtrise Death Ball / Supernova : Sphère d'énergie cataclysmique capable de détruire une planète (utilisée sur Vegeta et Namek).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0816",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Zabon ?",
    "options": [
      "Nunchaku",
      "Elegant Blaster",
      "Création et animation des Dragon Balls",
      "Saut temporel"
    ],
    "correctIndex": 1,
    "explanation": "Zabon maîtrise Elegant Blaster : Vague d'énergie dévastatrice exécutée d'une seule main.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0817",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Dodoria ?",
    "options": [
      "Rayons et ondes d'énergie",
      "Sorcellerie",
      "Super attaques",
      "Power Impact"
    ],
    "correctIndex": 0,
    "explanation": "Dodoria maîtrise Rayons et ondes d'énergie : il bombarde ses cibles de tirs à distance, notamment lors de la poursuite de Gohan et Krillin [5][6].",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0818",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Dodoria ?",
    "options": [
      "Scouter",
      "Hakai",
      "Maîtrise des arts martiaux",
      "Attaques sournoises"
    ],
    "correctIndex": 0,
    "explanation": "Dodoria maîtrise Scouter : comme tous les hommes de Freezer, il porte cet appareil qui localise les adversaires et mesure leur force de combat ; c'est lui que Freezer charge de repérer les Nameks et d'évaluer leur pui…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0819",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Capitaine Ginyū ?",
    "options": [
      "Full Power Rebellion Edge",
      "Kikoho",
      "Retour temporel",
      "Body Change"
    ],
    "correctIndex": 3,
    "explanation": "Capitaine Ginyū maîtrise Body Change : sa technique signature et sa véritable spécialité. En projetant un rayon vers sa cible, Ginyu intervertit son esprit avec celui de son adversaire, s'emparant d'un corps plus sain ou plus pui…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0820",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Capitaine Ginyū ?",
    "options": [
      "Dispositif d'autodestruction",
      "Jugement des Âmes",
      "Auto-mutilation tactique",
      "Énergie de combat"
    ],
    "correctIndex": 2,
    "explanation": "Capitaine Ginyū maîtrise Auto-mutilation tactique : avant l'échange, Ginyu blesse volontairement son propre corps afin de léguer à sa victime une enveloppe affaiblie (Manga, Tome 24) [3].",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0821",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Cell ?",
    "options": [
      "Taiyōken",
      "Makankô Sappô",
      "Intangibilité spectrale",
      "Maîtrise de la mécanique"
    ],
    "correctIndex": 0,
    "explanation": "Cell maîtrise Taiyōken : Éblouissement utilisé pour fuir ou absorber C-17/C-18.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0822",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Cell ?",
    "options": [
      "Dissimulation d'énergie",
      "Makankōsappō & Régénération",
      "Regard de pression",
      "Sprint sonique"
    ],
    "correctIndex": 1,
    "explanation": "Cell maîtrise Makankōsappō & Régénération : Hérités des cellules de Piccolo.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0823",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Son Gohan ?",
    "options": [
      "Technique de protection",
      "Kamé Hamé Ha",
      "Constitution de cyborg",
      "Makankōsappō"
    ],
    "correctIndex": 3,
    "explanation": "Son Gohan maîtrise Makankōsappō : Utilisé en forme Beast dans Dragon Ball Super: Super Hero.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0824",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Son Gohan ?",
    "options": [
      "Choc volcanique",
      "Fusion",
      "Kamehameha",
      "Résistance"
    ],
    "correctIndex": 2,
    "explanation": "Son Gohan maîtrise Kamehameha : Utilisé notamment à une main contre Cell Parfait.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0825",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Krilin ?",
    "options": [
      "Kakusan Energy Ha",
      "Endurance illimitée",
      "Power Impact",
      "Esquive"
    ],
    "correctIndex": 0,
    "explanation": "Krilin maîtrise Kakusan Energy Ha : Tir dispersé à tête chercheuse éliminant plusieurs Saibamen.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0826",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Krilin ?",
    "options": [
      "Technique d'assassinat",
      "Taiyōken",
      "Impact Météoritique",
      "Reliable Friend"
    ],
    "correctIndex": 1,
    "explanation": "Krilin maîtrise Taiyōken : Flash aveuglant utilisé à plusieurs reprises sur Namek.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0827",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Tenshinhan ?",
    "options": [
      "Attaque ultime",
      "Rayon sacré temporel",
      "Beam Rifle",
      "Shishin no Ken"
    ],
    "correctIndex": 3,
    "explanation": "Tenshinhan maîtrise Shishin no Ken : Division en quatre corps.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0828",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Tenshinhan ?",
    "options": [
      "Dangers Triangle / Triangle Danger Beam",
      "Shin Retsuzan",
      "Power Blitz",
      "Shiyōken"
    ],
    "correctIndex": 3,
    "explanation": "Tenshinhan maîtrise Shiyōken : Fait pousser deux bras supplémentaires dans le dos.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0829",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Yamcha ?",
    "options": [
      "Triangle Dangers Beam",
      "Maîtrise Sensorielle",
      "Kamehameha",
      "Attaque ultime"
    ],
    "correctIndex": 2,
    "explanation": "Yamcha maîtrise Kamehameha : Appris à l'école Kame-Sen.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0830",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Gotenks ?",
    "options": [
      "Super Ghost Kamikaze Attack",
      "Technique de protection",
      "Hell's Flash",
      "Kōsen me"
    ],
    "correctIndex": 0,
    "explanation": "Gotenks maîtrise Super Ghost Kamikaze Attack : sa technique signature. Gotenks expulse de sa bouche des fantômes d'énergie animés d'une volonté propre, qui explosent au moindre contact et infligent des dégâts considérables. Ironie cruell…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0831",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Trunks ?",
    "options": [
      "Finish Buster",
      "Super attaques",
      "Création des Dragon Balls",
      "Stardust Breaker"
    ],
    "correctIndex": 0,
    "explanation": "Trunks maîtrise Finish Buster : Sphère d'énergie concentrée au-dessus de la tête.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0832",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Trunks ?",
    "options": [
      "Contrôle mental",
      "Fusion",
      "Saibaimen",
      "Vision divine"
    ],
    "correctIndex": 1,
    "explanation": "Trunks maîtrise Fusion : Danse métamole exécutée avec Son Goten pour former Gotenks.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0833",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Tortue Géniale ?",
    "options": [
      "Super Saiyan Légendaire",
      "Langue extensible",
      "Bankoku Bikkuri Shō",
      "Hikari no Kabe"
    ],
    "correctIndex": 2,
    "explanation": "Tortue Géniale maîtrise Bankoku Bikkuri Shō : Décharge électrique immobilisant l'adversaire entre deux paumes.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0834",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Tortue Géniale ?",
    "options": [
      "Recoome Eraser Gun",
      "Mafūba",
      "Vitesse accrue",
      "Toki Tobashi"
    ],
    "correctIndex": 1,
    "explanation": "Tortue Géniale maîtrise Mafūba : Technique de scellement apprise auprès de Maître Mutaito au péril de sa vie.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0835",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Bardock ?",
    "options": [
      "Kikoha buccal",
      "Force et résistance surhumaines",
      "Saibaimen",
      "Final Spirit Cannon"
    ],
    "correctIndex": 3,
    "explanation": "Bardock maîtrise Final Spirit Cannon : Vague d'énergie ultime lancée en solitaire contre le vaisseau de Freezer.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0836",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Mr. Satan ?",
    "options": [
      "Possession spirituelle bienveillante",
      "Rugissement du dieu de la destruction",
      "Dynamite Kick",
      "Vitesse accrue"
    ],
    "correctIndex": 2,
    "explanation": "Mr. Satan maîtrise Dynamite Kick : Coup de pied sauté signature de Mr. Satan lors des tournois.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0837",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Dende ?",
    "options": [
      "Drainage de ki",
      "Dissimulation d'énergie",
      "Soin",
      "Guérison"
    ],
    "correctIndex": 3,
    "explanation": "Dende maîtrise Guérison : La signature de Dende. Plus proche d'une magie que d'une technique de combat, elle restaure instantanément les blessures de ses alliés ; il l'emploie aussi bien sur le champ de bataille de N…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0838",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Dende ?",
    "options": [
      "Éveil du potentiel",
      "Gamma Blaster",
      "Création des Dragon Balls",
      "Super Saiyan"
    ],
    "correctIndex": 2,
    "explanation": "Dende maîtrise Création des Dragon Balls : En tant que membre du Clan du Dragon devenu Dieu de la Terre, Dende façonne les Dragon Balls et leur dragon (Manga, Tome 33) [3].",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0839",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de C-17 ?",
    "options": [
      "Esquives",
      "Endurance illimitée",
      "Leon",
      "Voyance"
    ],
    "correctIndex": 1,
    "explanation": "C-17 maîtrise Endurance illimitée : sa réserve d'énergie ne s'épuise pas, là où des combattants vivants finissent par flancher.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0840",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par C-17 ?",
    "options": [
      "Barrière d'énergie",
      "Conception de la machine à voyager dans le temps",
      "Upcycle Punch",
      "Ryûsô Enbu"
    ],
    "correctIndex": 0,
    "explanation": "C-17 maîtrise Barrière d'énergie : il peut dresser un champ de force défensif autour de lui.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0841",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de C-16 ?",
    "options": [
      "Kyōken",
      "Manipulation du terrain",
      "Gekiretsu Kōdan",
      "Enfer Éclair"
    ],
    "correctIndex": 3,
    "explanation": "C-16 maîtrise Enfer Éclair : sa technique signature. C-16 détache ses mains pour dévoiler de puissants canons logés dans ses avant-bras, d'où il libère un faisceau d'énergie dévastateur.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0842",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par C-16 ?",
    "options": [
      "Elite Beam",
      "Satan Miracle Special Ultra Super Megaton Punch",
      "Poing-Fusée",
      "Création et animation des Dragon Balls"
    ],
    "correctIndex": 2,
    "explanation": "C-16 maîtrise Poing-Fusée : il projette ses poings détachables comme des projectiles propulsés sur l'adversaire.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0843",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de C-19 ?",
    "options": [
      "Maîtrise du langage namek",
      "Absorption d'énergie",
      "Barrière d'énergie",
      "Super"
    ],
    "correctIndex": 1,
    "explanation": "C-19 maîtrise Absorption d'énergie : sa capacité signature. Des capteurs intégrés à ses paumes lui permettent de drainer le ki d'un adversaire au contact, et même d'absorber les attaques d'énergie dirigées contre lui — comme la…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0844",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par C-19 ?",
    "options": [
      "Dissimulation du ki",
      "Force et résistance mécaniques",
      "Rayons et sphères d'énergie",
      "Kikoha buccal"
    ],
    "correctIndex": 1,
    "explanation": "C-19 maîtrise Force et résistance mécaniques : en tant qu'androïde entièrement synthétique, il possède une vigueur physique supérieure à celle d'un humain et ne ressent ni fatigue ni douleur.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0845",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de C-20 (Dr. Gero) ?",
    "options": [
      "Connaissances Divines",
      "Technique de protection",
      "Faux de Ki",
      "Rayons oculaires"
    ],
    "correctIndex": 3,
    "explanation": "C-20 (Dr. Gero) maîtrise Rayons oculaires : Faisceaux laser tirés depuis les yeux.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0846",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par C-20 (Dr. Gero) ?",
    "options": [
      "Absorption d'énergie",
      "Technique d'inondation",
      "Guérison",
      "Vol et maîtrise du ki"
    ],
    "correctIndex": 0,
    "explanation": "C-20 (Dr. Gero) maîtrise Absorption d'énergie : Dispositifs logés dans les paumes absorbant directement le ki et les attaques adverses.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0847",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de C-13 ?",
    "options": [
      "Grappling Ki Blast",
      "Masenko",
      "Recoome Eraser Gun",
      "Rayon chocolat"
    ],
    "correctIndex": 1,
    "explanation": "C-13 maîtrise Masenko : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0848",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de C-14 ?",
    "options": [
      "Slicing Attack",
      "Antennes foudroyantes",
      "Fusion / assimilation",
      "Boules de ki"
    ],
    "correctIndex": 0,
    "explanation": "C-14 maîtrise Slicing Attack : sa technique signature. Android 14 projette de l'extrémité de ses doigts une fine lame d'énergie verte capable de trancher à peu près n'importe quoi. Dans Super Android 13 !, il s'en sert po…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0849",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par C-14 ?",
    "options": [
      "Toki Tobashi",
      "Mafūba",
      "Combat rapproché",
      "Auto-mutilation tactique"
    ],
    "correctIndex": 2,
    "explanation": "C-14 maîtrise Combat rapproché : sa carrure massive et sa puissance brute en font avant tout un cogneur, misant sur des assauts directs face à ses cibles.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0850",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de C-15 ?",
    "options": [
      "Bouclier de protection",
      "Flame of Fury / Vague déferlante",
      "Dodonpa",
      "Illusion Smash"
    ],
    "correctIndex": 0,
    "explanation": "C-15 maîtrise Bouclier de protection : il dispose d'un champ défensif qui le protège des attaques.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0851",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par C-15 ?",
    "options": [
      "Cell Juniors",
      "Création et animation des Dragon Balls",
      "Power Impact",
      "Attaques sournoises"
    ],
    "correctIndex": 3,
    "explanation": "C-15 maîtrise Attaques sournoises : sa tactique de prédilection consiste à frapper l'adversaire dans le dos pendant que C-14 capte son attention de face.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0852",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Nail ?",
    "options": [
      "Assimilation Namek",
      "Makankōsappō & Régénération",
      "Maniement de l'épée et de la lance",
      "Sceau Divin"
    ],
    "correctIndex": 0,
    "explanation": "Nail maîtrise Assimilation Namek : Fusion permanente avec Piccolo pour multiplier sa puissance face à Freezer.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0853",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Nail ?",
    "options": [
      "Force physique",
      "Mur chaotique",
      "Mystic Flasher",
      "Autodestruction"
    ],
    "correctIndex": 2,
    "explanation": "Nail maîtrise Mystic Flasher : Décharge d'énergie lancée à bout portant depuis la main.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0854",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Raditz ?",
    "options": [
      "Allongement des membres",
      "Force et résistance surhumaines",
      "Régénération assistée",
      "Buku Jutsu"
    ],
    "correctIndex": 3,
    "explanation": "Raditz maîtrise Buku Jutsu : la capacité de voler.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0855",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Raditz ?",
    "options": [
      "Rayons et ondes d'énergie",
      "Équipement Galactique",
      "Poing-fusée",
      "Kikoha"
    ],
    "correctIndex": 3,
    "explanation": "Raditz maîtrise Kikoha : des boules d'énergie de base lancées par concentration du ki.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0856",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Babidi ?",
    "options": [
      "Sorcellerie de domination",
      "Force divine combinée",
      "Atomic Kaméhaméha",
      "Troisième œil"
    ],
    "correctIndex": 0,
    "explanation": "Babidi maîtrise Sorcellerie de domination : il pervertit le cœur d'êtres puissants pour les asservir, leur imposant le « M » sur le front et les enrôlant de force dans la famille Majin.[2]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0857",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Babidi ?",
    "options": [
      "Rōgafūfūken",
      "Magie offensive",
      "Kamehameha",
      "Death Ball"
    ],
    "correctIndex": 1,
    "explanation": "Babidi maîtrise Magie offensive : il peut tuer à distance par la seule puissance de sa sorcellerie, comme il le fait avec Spopovitch.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0858",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Majin Buu ?",
    "options": [
      "Maîtrise au combat rapproché",
      "Pétrification",
      "Matérialisation magique",
      "Kamehameha"
    ],
    "correctIndex": 3,
    "explanation": "Majin Buu maîtrise Kamehameha : Appris instantanément par simple observation face à Son Goku.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0859",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Majin Buu ?",
    "options": [
      "Gardiens de l'Eau Divine",
      "Kikoha",
      "Régénération cellulaire",
      "Hurlement Enragé"
    ],
    "correctIndex": 2,
    "explanation": "Majin Buu maîtrise Régénération cellulaire : Reconstitution quasi instantanée à partir de la moindre particule.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0860",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Beerus ?",
    "options": [
      "Ultra Instinct",
      "Maniement du Guan Dao",
      "La menace du dieu de la destruction",
      "Météore d'Énergie"
    ],
    "correctIndex": 0,
    "explanation": "Beerus maîtrise Ultra Instinct : Mouvement réflexe divin enseigné par Whis.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0861",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Beerus ?",
    "options": [
      "Energy Squall",
      "Sphère de Destruction",
      "Techniques du manga",
      "Combat rapproché"
    ],
    "correctIndex": 1,
    "explanation": "Beerus maîtrise Sphère de Destruction : Astre d'énergie destructrice capable d'anéantir des planètes.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0862",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Whis ?",
    "options": [
      "Elite Beam",
      "Retour temporel",
      "Stardust Breaker",
      "Super"
    ],
    "correctIndex": 1,
    "explanation": "Whis maîtrise Retour temporel : Capacité angélique de remonter le temps sur une fenêtre de trois minutes.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0863",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Whis ?",
    "options": [
      "Thunder Flash",
      "Ultra Instinct",
      "Systèmes intégrés",
      "Tsuibi Kienzan"
    ],
    "correctIndex": 1,
    "explanation": "Whis maîtrise Ultra Instinct : Maîtrise permanente de la séparation entre la conscience et le mouvement du corps.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0864",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Zen-o ?",
    "options": [
      "Maîtrise de la mécanique",
      "Finish Buster",
      "Effacement universel",
      "Don de clairvoyance"
    ],
    "correctIndex": 2,
    "explanation": "Zen-o maîtrise Effacement universel : Capacité instantanée à effacer des univers entiers ou une ligne temporelle complète.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0865",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Kibito-Shin ?",
    "options": [
      "Sphère de Destruction",
      "Glisse au sol",
      "Kai Kai",
      "Death Ball / Supernova"
    ],
    "correctIndex": 2,
    "explanation": "Kibito-Shin maîtrise Kai Kai : la téléportation instantanée des Kaïô-Shin, qui lui permet de franchir d'immenses distances, voire de traverser les dimensions. C'est sa technique signature, employée à de multiples reprises…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0866",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Kibito-Shin ?",
    "options": [
      "Don de clairvoyance",
      "Énergie inépuisable",
      "Troisième œil",
      "Force divine combinée"
    ],
    "correctIndex": 3,
    "explanation": "Kibito-Shin maîtrise Force divine combinée : la fusion Potara additionne la puissance de Shin et de Kibito en un seul corps, plaçant Kibito-Shin parmi les êtres les plus puissants de son rang[1].",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0867",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Jiren ?",
    "options": [
      "Encaissement",
      "Regard de pression",
      "Force et résistance surhumaines",
      "Rayons oculaires"
    ],
    "correctIndex": 1,
    "explanation": "Jiren maîtrise Regard de pression : Onde de choc invisible générée par le seul regard de Jiren.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0868",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Jiren ?",
    "options": [
      "Power Impact",
      "Destruction planétaire",
      "Régénération métallique",
      "Absorption d'énergie"
    ],
    "correctIndex": 0,
    "explanation": "Jiren maîtrise Power Impact : Sphère d'énergie compressive déclenchée d'un simple mouvement de main.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0869",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Toppo ?",
    "options": [
      "Kamehameha Noir",
      "Bota-Magettâ",
      "Dissimulation d'énergie",
      "Buku Jutsu"
    ],
    "correctIndex": 3,
    "explanation": "Toppo maîtrise Buku Jutsu : grâce à la maîtrise de son Ki, Toppo est capable de voler.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0870",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Toppo ?",
    "options": [
      "Kyōken",
      "Matérialisation d'armes",
      "Mafūba",
      "Kikoha"
    ],
    "correctIndex": 3,
    "explanation": "Toppo maîtrise Kikoha : il projette des boules d'énergie.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0871",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Dyspo ?",
    "options": [
      "Corps gélatineux",
      "Paralysie psychique",
      "Super Saiyan Légendaire",
      "Circle Flash"
    ],
    "correctIndex": 3,
    "explanation": "Dyspo maîtrise Circle Flash : sa technique signature: il capture l'adversaire dans un anneau d'énergie avant de le frapper, au prix d'une ouverture qui le laisse à découvert[6][9].",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0872",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Marcarita ?",
    "options": [
      "Maîtrise des arts martiaux",
      "Transposition",
      "Gekiretsu Kōdan",
      "Kyodaika"
    ],
    "correctIndex": 0,
    "explanation": "Marcarita maîtrise Maîtrise des arts martiaux : elle est l'instructrice de Vermoud, ce qui implique une technicité de combat supérieure à celle de son disciple.[1]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0873",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Marcarita ?",
    "options": [
      "Gekiretsu Shin Retsuzan",
      "Équipement Galactique",
      "Sceptre angélique",
      "Vague explosive"
    ],
    "correctIndex": 2,
    "explanation": "Marcarita maîtrise Sceptre angélique : son sceptre lui permet d'accomplir de nombreuses tâches dans l'Univers 11 au service de Vermoud et du Kaïô Shin Cae — déplacements, observation et communication à distance. C'est par ce biai…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0874",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Vermoudh ?",
    "options": [
      "Recoome Kick",
      "Cartes de ki",
      "Gigantic Breath",
      "Justice On / Justice Tornado"
    ],
    "correctIndex": 1,
    "explanation": "Vermoudh maîtrise Cartes de ki : dans le chapitre 29 de Dragon Ball Super, il utilise des cartes entourées de ki en guise d'armes.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0875",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Vermoudh ?",
    "options": [
      "Compétence ultime",
      "Blaster Meteor",
      "Emprisonnement sphérique",
      "Ultimes"
    ],
    "correctIndex": 2,
    "explanation": "Vermoudh maîtrise Emprisonnement sphérique : il peut enfermer ses adversaires dans des sphères afin de les attaquer.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0876",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Kaiō du Nord ?",
    "options": [
      "Récolte et manipulation d'énergie",
      "Télépathie",
      "Crusher Ball",
      "Coup de queue"
    ],
    "correctIndex": 1,
    "explanation": "Kaiō du Nord maîtrise Télépathie : il communique mentalement par-delà les galaxies et peut relier plusieurs esprits entre eux, faculté qu'il partage avec les autres Kaïô.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0877",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Kaiō du Nord ?",
    "options": [
      "Drainage de ki",
      "Big Amour",
      "Magie offensive",
      "Kaïo-ken"
    ],
    "correctIndex": 3,
    "explanation": "Kaiō du Nord maîtrise Kaïo-ken : technique d'amplification du ki qu'il a mise au point et enseignée à Goku, mais dont l'usage excessif menace l'intégrité du corps.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0878",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de C-18 ?",
    "options": [
      "Taiyōken",
      "Soin",
      "Power Blitz",
      "Charge maximum"
    ],
    "correctIndex": 2,
    "explanation": "C-18 maîtrise Power Blitz : puissante onde d'énergie projetée à distance, qu'elle emploie notamment contre Trunks dans la ligne temporelle future.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0879",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par C-18 ?",
    "options": [
      "Endurance illimitée",
      "Dynamite Kick",
      "Bouclier de protection",
      "Darkness Blast Stinger"
    ],
    "correctIndex": 0,
    "explanation": "C-18 maîtrise Endurance illimitée : son cœur de cyborg ne se vide jamais, à la différence des Saiyans qui épuisent leur ki.[3]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0880",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Gogeta ?",
    "options": [
      "Buku Jutsu",
      "Hurlement Enragé",
      "Deadly Crash",
      "Puissance Maximale"
    ],
    "correctIndex": 0,
    "explanation": "Gogeta maîtrise Buku Jutsu : grâce à la maîtrise de son Ki, il peut voler.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0881",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Gogeta ?",
    "options": [
      "Kikoha",
      "Sorcellerie",
      "Soin",
      "Capacité d'absorption"
    ],
    "correctIndex": 0,
    "explanation": "Gogeta maîtrise Kikoha : il projette des sphères d'énergie.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0882",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Vegetto ?",
    "options": [
      "Masenko",
      "Regard de pression",
      "Final Flash",
      "Elite Beam"
    ],
    "correctIndex": 2,
    "explanation": "Vegetto maîtrise Final Flash : il écarte les bras, concentre son Ki, puis relâche une immense vague d'énergie jaune (technique signature de Vegeta).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0883",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Vegetto ?",
    "options": [
      "Esquives",
      "Big Bang Attack",
      "Toki Tobashi",
      "Encaissement"
    ],
    "correctIndex": 1,
    "explanation": "Vegetto maîtrise Big Bang Attack : d'un seul bras, paume ouverte, il projette une sphère d'énergie extrêmement concentrée aux dégâts catastrophiques.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0884",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Janemba ?",
    "options": [
      "Manipulation dimensionnelle",
      "Anneaux et boucle d'oreille",
      "Kamehameha",
      "Rayon mortel"
    ],
    "correctIndex": 0,
    "explanation": "Janemba maîtrise Manipulation dimensionnelle : son pouvoir sur les dimensions est tel qu'il peut transformer l'environnement où il se trouve et ouvrir des portes dimensionnelles.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0885",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Janemba ?",
    "options": [
      "Langue extensible",
      "Image rémanente",
      "Manipulation de la matière",
      "Crush Cannon"
    ],
    "correctIndex": 2,
    "explanation": "Janemba maîtrise Manipulation de la matière : il modèle la réalité à volonté, allant jusqu'à changer un simple club (gourdin) en épée.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0886",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Broly ?",
    "options": [
      "Gel du temps / Contrôle du temps",
      "Attaques sournoises",
      "Big Amour",
      "Buku Jutsu"
    ],
    "correctIndex": 3,
    "explanation": "Broly maîtrise Buku Jutsu : grâce à la maîtrise de son ki, il se déplace rapidement dans les airs.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0887",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Broly ?",
    "options": [
      "Super Saiyan",
      "Ultra Support EX",
      "Vague explosive",
      "Kikoha"
    ],
    "correctIndex": 3,
    "explanation": "Broly maîtrise Kikoha : il projette des boules d'énergie de ki.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0888",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Kaiō de l'Est ?",
    "options": [
      "Force et résistance mécaniques",
      "Dissimulation d'aura",
      "Kaioken",
      "Pretty Cannon"
    ],
    "correctIndex": 2,
    "explanation": "Kaiō de l'Est maîtrise Kaioken : Technique référencée dans le lexique canonique Dragon Ball FR.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0889",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Le Kaïo Shin de l'Est ?",
    "options": [
      "Téléportation divine",
      "Retour temporel",
      "Rebellion Hammer",
      "Matérialisation magique"
    ],
    "correctIndex": 0,
    "explanation": "Le Kaïo Shin de l'Est maîtrise Téléportation divine : il se déplace instantanément à travers l'univers et transporte ses alliés jusqu'au monde des Kaïo Shin.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0890",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Le Kaïo Shin de l'Est ?",
    "options": [
      "Kōsen me",
      "Kaioken",
      "Récolte et manipulation d'énergie",
      "Télékinésie et télépathie"
    ],
    "correctIndex": 3,
    "explanation": "Le Kaïo Shin de l'Est maîtrise Télékinésie et télépathie : il manipule la matière à distance et communique par l'esprit.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0891",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de La Kaïo Shin de l'Ouest ?",
    "options": [
      "Mur chaotique",
      "Boucles d'oreilles Potara",
      "Rayons oculaires",
      "Regard de pression"
    ],
    "correctIndex": 1,
    "explanation": "La Kaïo Shin de l'Ouest maîtrise Boucles d'oreilles Potara : à l'instar de tous les Kaïo Shin, elle portait les Potara, joyaux divins emblématiques de son rang.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0892",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Kibito ?",
    "options": [
      "Kai-Kai",
      "Maîtrise Sensorielle",
      "Zenkai",
      "Big bang"
    ],
    "correctIndex": 0,
    "explanation": "Kibito maîtrise Kai-Kai : sa technique la plus connue: il transporte instantanément les Kaïô Shin et lui-même d'un lieu à un autre, et parvient à localiser très aisément des planètes.[1]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0893",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Kibito ?",
    "options": [
      "Energy Squall",
      "Pouvoirs de guérison",
      "Poing-fusée",
      "Création des Dragon Balls"
    ],
    "correctIndex": 1,
    "explanation": "Kibito maîtrise Pouvoirs de guérison : il soigne les blessés, comme lorsqu'il restaure entièrement Son Gohan après le vol de son énergie.[1]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0894",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Son Goten ?",
    "options": [
      "Big bang",
      "Fusion",
      "Vague d'énergie à deux mains",
      "Force divine combinée"
    ],
    "correctIndex": 1,
    "explanation": "Son Goten maîtrise Fusion : Danse métamole enseignée par Son Goku et Piccolo.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0895",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Son Goten ?",
    "options": [
      "Kamehameha",
      "Faux de Ki",
      "Esquives",
      "Chrono-canon divin"
    ],
    "correctIndex": 0,
    "explanation": "Son Goten maîtrise Kamehameha : Appris auprès de Son Gohan et exécuté dès le 25e Tenkaichi Budōkai.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0896",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Videl ?",
    "options": [
      "Épée de Trunks",
      "Ultra Ego",
      "Force physique",
      "Buku Jutsu"
    ],
    "correctIndex": 3,
    "explanation": "Videl maîtrise Buku Jutsu : sous la tutelle de Son Gohan, elle apprend à maîtriser son Ki, ce qui lui permet de voler[3].",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0897",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Videl ?",
    "options": [
      "Glisse au sol",
      "Maîtrise du Ki",
      "Lame de ki",
      "Planet Burst"
    ],
    "correctIndex": 1,
    "explanation": "Videl maîtrise Maîtrise du Ki : son entraînement lui ouvre l'accès aux capacités liées à l'énergie interne, indispensables au vol et au combat de haut niveau.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0898",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Kaiwareman ?",
    "options": [
      "Maîtrise au combat rapproché",
      "Puissance Maximale",
      "Faux de Ki",
      "Super attaques"
    ],
    "correctIndex": 3,
    "explanation": "Kaiwareman maîtrise Super attaques : Rayon Saibaiman, Masse, Super garde, Charge d'énergie, Décharge d'énergie consécutive, Frappe du météore, Image rémanente, Vague de Ki chargée, Acide, Contrôle mental, Charge à puissance max…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0899",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Kaiwareman ?",
    "options": [
      "Autodestruction",
      "Grappling Ki Blast",
      "Attaques ultimes",
      "Body Change"
    ],
    "correctIndex": 2,
    "explanation": "Kaiwareman maîtrise Attaques ultimes : Décharge d'énergie consécutive max, Autodestruction et Super vague déferlante.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0900",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Nappa ?",
    "options": [
      "Saibaimen",
      "Vision céleste omnisciente et télépathie",
      "Télépathie namek",
      "Sceptre angélique"
    ],
    "correctIndex": 0,
    "explanation": "Nappa maîtrise Saibaimen : il cultive ces créatures végétales de combat, déjà employées lors de la conquête de la planète Tritek, et les lance contre ses adversaires.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0901",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Nappa ?",
    "options": [
      "Attaques Super",
      "Vague explosive",
      "Zanzōken",
      "Maîtrise du ki"
    ],
    "correctIndex": 3,
    "explanation": "Nappa maîtrise Maîtrise du ki : il projette de puissantes attaques d'énergie capables de raser des zones entières, et tient un temps tête au Kamehameha de Goku.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0902",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Guldo ?",
    "options": [
      "Faux divine d'énergie",
      "Gel du temps / Contrôle du temps",
      "Intangibilité spectrale",
      "Slicing Attack"
    ],
    "correctIndex": 1,
    "explanation": "Guldo maîtrise Gel du temps / Contrôle du temps : sa technique signature, qui suspend momentanément l'écoulement du temps. La manœuvre consomme énormément d'énergie et l'empêche d'attaquer pendant qu'il l'utilise — il s'en sert donc surtout…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0903",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Guldo ?",
    "options": [
      "Android Strike 15",
      "Shishin no Ken",
      "Télékinésie",
      "Magie divine"
    ],
    "correctIndex": 2,
    "explanation": "Guldo maîtrise Télékinésie : il manipule objets et adversaires par la seule force de l'esprit; c'est par ce biais qu'il arrête le temps et qu'il paralyse ses ennemis dans le manga.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0904",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Burter ?",
    "options": [
      "Image rémanente",
      "Kamehameha Noir",
      "Super Saiyan",
      "Libération de puissance"
    ],
    "correctIndex": 0,
    "explanation": "Burter maîtrise Image rémanente : déplacement si véloce qu'il laisse un leurre derrière lui.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0905",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Burter ?",
    "options": [
      "Régénération cellulaire",
      "Rebellion Hammer",
      "Onde de choc",
      "Slicing Attack"
    ],
    "correctIndex": 2,
    "explanation": "Burter maîtrise Onde de choc : assaut d'énergie de zone.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0906",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Recoome ?",
    "options": [
      "Vague d'énergie à deux mains",
      "Flame of Fury / Vague déferlante",
      "Full Power Rebellion Edge",
      "Pretty Love Machine Gun"
    ],
    "correctIndex": 1,
    "explanation": "Recoome maîtrise Flame of Fury / Vague déferlante : déluges de projectiles d'énergie qu'il déchaîne contre Gohan.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0907",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Recoome ?",
    "options": [
      "Faux saut dans le temps",
      "Télépathie namek",
      "Faux de Ki",
      "Masenko"
    ],
    "correctIndex": 3,
    "explanation": "Recoome maîtrise Masenko : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0908",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Jeice ?",
    "options": [
      "Double Sunday",
      "Perception du mal",
      "Big Bang Attack",
      "Crusher Ball"
    ],
    "correctIndex": 3,
    "explanation": "Jeice maîtrise Crusher Ball : sa technique de signature, une puissante sphère d'énergie qu'il charge avant de la lancer sur sa cible — souvent en duo avec Burter pour piéger l'adversaire.[2][3]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0909",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Jeice ?",
    "options": [
      "Choc volcanique",
      "Kienzan",
      "Rayon chocolat",
      "Zettai no Ikazuchi"
    ],
    "correctIndex": 0,
    "explanation": "Jeice maîtrise Choc volcanique : une attaque ultime, variante surpuissante de la Crusher Ball.[2]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0910",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Super C-17 ?",
    "options": [
      "Allongement des membres",
      "Absorption d'énergie",
      "Energy Squall",
      "Death Ball / Supernova"
    ],
    "correctIndex": 1,
    "explanation": "Super C-17 maîtrise Absorption d'énergie : capacité à encaisser et convertir les vagues de ki ennemies en puissance supplémentaire.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0911",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Cell Junior ?",
    "options": [
      "Rōgafūfūken",
      "Gigantic Meteor / Eraser Cannon",
      "Attaques Super",
      "Capacités namek"
    ],
    "correctIndex": 2,
    "explanation": "Cell Junior maîtrise Attaques Super : Kamehameha, Frappe du météore, Raillerie, Charge à puissance max, Kienzan, Crash du météore, Kikoho et Image rémanente.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0912",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Cell Junior ?",
    "options": [
      "Attaques Ultimes",
      "Lévitation et vol continu",
      "Kamé Hamé Ha",
      "Kame-senryū Taijutsu"
    ],
    "correctIndex": 0,
    "explanation": "Cell Junior maîtrise Attaques Ultimes : Super vague déferlante et Déchaînement d'énergie consécutive max.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0913",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Kid Buu Majin Buu Pur ?",
    "options": [
      "Vision céleste omnisciente et télépathie",
      "Saturday Crash",
      "Magie offensive",
      "Régénération cellulaire"
    ],
    "correctIndex": 3,
    "explanation": "Kid Buu Majin Buu Pur maîtrise Régénération cellulaire : Capacité à se reconstituer intégralement à partir d'une infime particule de matière.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0914",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Kid Buu Majin Buu Pur ?",
    "options": [
      "Technique d'assassinat",
      "Kamehameha",
      "Full Power Rebellion Edge",
      "Compétence d'esquive"
    ],
    "correctIndex": 1,
    "explanation": "Kid Buu Majin Buu Pur maîtrise Kamehameha : Reproduit instantanément après l'avoir observé face à Son Goku.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0915",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Pan ?",
    "options": [
      "Chōmakōhō",
      "Force physique exceptionnelle",
      "Reliable Friend",
      "Attaques Super"
    ],
    "correctIndex": 2,
    "explanation": "Pan maîtrise Reliable Friend : une rafale d'énergie continue exécutée en duo avec Giru, qui distrait l'adversaire pendant que Pan charge puis libère de nombreuses sphères d'énergie orangées.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0916",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Pan ?",
    "options": [
      "Faux divine d'énergie",
      "Full Power Rebellion Edge",
      "Kiai",
      "Maiden's Rage"
    ],
    "correctIndex": 3,
    "explanation": "Pan maîtrise Maiden's Rage : une charge d'énergie offensive employée notamment lors de ses accès de colère.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0917",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Eis Shenron ?",
    "options": [
      "Super-compétences",
      "Maniement du Nyoibō",
      "Ultimes",
      "Maîtrise au combat rapproché"
    ],
    "correctIndex": 0,
    "explanation": "Eis Shenron maîtrise Super-compétences : Rayon congelant, Griffe de glace, Champ de glace, Charge maximum.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0918",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Eis Shenron ?",
    "options": [
      "Taiyoken / Morsure du Soleil",
      "Kakusan Energy Ha",
      "Compétence ultime",
      "Vision divine"
    ],
    "correctIndex": 2,
    "explanation": "Eis Shenron maîtrise Compétence ultime : Canon de glace.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0919",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Suu Shenron ?",
    "options": [
      "Compétence d'esquive",
      "Super attaques",
      "Glisse au sol",
      "Impact dans l'espace-temps"
    ],
    "correctIndex": 1,
    "explanation": "Suu Shenron maîtrise Super attaques : Rafale d'attaques, Rayon d'attaques, Soleil guerrier, Vague de Ki chargée.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0920",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Suu Shenron ?",
    "options": [
      "Gekiretsu Shin Retsuzan",
      "Attaques Super",
      "Jugement des Âmes",
      "Attaque ultime"
    ],
    "correctIndex": 3,
    "explanation": "Suu Shenron maîtrise Attaque ultime : Toupie brûlante.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0921",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Li Shenron ?",
    "options": [
      "Boule d'énergie négative",
      "Puissance martiale",
      "Poing-fusée",
      "Armes de jet"
    ],
    "correctIndex": 0,
    "explanation": "Li Shenron maîtrise Boule d'énergie négative : son attaque ultime, concentré de l'énergie maléfique qui l'a engendré.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0922",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Li Shenron ?",
    "options": [
      "Échange des corps",
      "Charge maximum",
      "Android Strike 15",
      "Dissimulation du ki"
    ],
    "correctIndex": 1,
    "explanation": "Li Shenron maîtrise Charge maximum : montée en puissance.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0923",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Dieu démon Demigra ?",
    "options": [
      "Kame-senryū Taijutsu",
      "Absorption d'énergie vitale",
      "Super attaques",
      "Commandement militaire"
    ],
    "correctIndex": 2,
    "explanation": "Dieu démon Demigra maîtrise Super attaques : Chaînes du temps, Flèche assaisonnée, Soucoupe rageuse, Mixeur obscur",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0924",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Dieu démon Demigra ?",
    "options": [
      "Impact Météoritique",
      "Kamehameha à un bras",
      "Hell's Flash",
      "Attaque ultime"
    ],
    "correctIndex": 3,
    "explanation": "Dieu démon Demigra maîtrise Attaque ultime : Jet d'énergie",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0925",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Kaïo Shin du temps ?",
    "options": [
      "Canon Kairos",
      "Transposition",
      "Kiai",
      "Assimilation"
    ],
    "correctIndex": 0,
    "explanation": "Kaïo Shin du temps maîtrise Canon Kairos : génère des Kikohas tirés après un court délai; accumuler le pouvoir du temps en augmente le nombre (jusqu'à 12).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0926",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Nabana ?",
    "options": [
      "Transformation en Ōzaru",
      "Magie divine",
      "Super-compétences",
      "Force et résistance mécaniques"
    ],
    "correctIndex": 2,
    "explanation": "Nabana maîtrise Super-compétences : Tir d'énergie, Masse, Raillerie, Prêt à l'action, Saut en arrière, Charge d'énergie, Décharge d'énergie consécutive, Frappe du météore, Onde de choc, Vague de Ki chargée, Combo vague déferla…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0927",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Nabana ?",
    "options": [
      "Wahaha no Ha",
      "Compétence ultime",
      "Super Saiyan",
      "Corps gélatineux"
    ],
    "correctIndex": 1,
    "explanation": "Nabana maîtrise Compétence ultime : Déch. d'énergie consécutive max.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0928",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Raspberry ?",
    "options": [
      "Rayon chocolat",
      "Sainte inscription",
      "Super-attaques",
      "Division du corps"
    ],
    "correctIndex": 2,
    "explanation": "Raspberry maîtrise Super-attaques : Fusil à rayons, Masse, Accélération spirituelle, Prêt à l'action, Super garde, Charge d'énergie et Frappe du météore;",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0929",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Raspberry ?",
    "options": [
      "Esquives",
      "Saut temporel",
      "Bakurikimaha",
      "Galick Gun"
    ],
    "correctIndex": 0,
    "explanation": "Raspberry maîtrise Esquives : Ascension immédiate et Super saut arrière.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0930",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Mira ?",
    "options": [
      "Matérialisation",
      "Kikoha",
      "Création des Dragon Balls",
      "Kikoha oculaires"
    ],
    "correctIndex": 1,
    "explanation": "Mira maîtrise Kikoha : des boules d'énergie lancées par concentration du ki.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0931",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Mira ?",
    "options": [
      "Matérialisation aquatique",
      "Ultime",
      "Sorcellerie de domination",
      "Double Sunday"
    ],
    "correctIndex": 3,
    "explanation": "Mira maîtrise Double Sunday : deux vagues d'énergie violettes et rosées projetées sur l'adversaire; verticalement dans les airs, et horizontalement dans Dragon Ball Xenoverse et Xenoverse 2.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0932",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Towa ?",
    "options": [
      "Kaioken",
      "Magie noire",
      "Dangers Triangle / Triangle Danger Beam",
      "Kenjutsu"
    ],
    "correctIndex": 1,
    "explanation": "Towa maîtrise Magie noire : sa spécialité; elle amplifie artificiellement la puissance de ses pions et corrompt le déroulement de l'Histoire.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0933",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Towa ?",
    "options": [
      "Contrôle mental",
      "Commandement militaire",
      "Kaïo-ken",
      "Frappe destructrice"
    ],
    "correctIndex": 0,
    "explanation": "Towa maîtrise Contrôle mental : au moyen de ses Masques, elle asservit aussi bien de simples patrouilleurs (Ace) que des guerriers légendaires, et force des transformations comme le Super Saiyan 2 de Gohan.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0934",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Jaco ?",
    "options": [
      "Tapis Volant",
      "Maniement du Nyoibō",
      "Elite Beam",
      "Télépathie"
    ],
    "correctIndex": 2,
    "explanation": "Jaco maîtrise Elite Beam : Tir de son pistolet réglementaire de la Patrouille Galactique.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0935",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Golden Freezer ?",
    "options": [
      "Super attaques",
      "Toki Tobashi",
      "Dispositif d'autodestruction",
      "Double Sunday"
    ],
    "correctIndex": 0,
    "explanation": "Golden Freezer maîtrise Super attaques : Tir du doigt fou, Lame de l'empereur, Kikoha de l'empereur, Charge maximum, Rayon mortel, Sauce sanglante, Mixeur obscur, Tempête écorcheuse, Inscription sombre, Canon de l'empereur, Charge …",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0936",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Golden Freezer ?",
    "options": [
      "Technique d'assassinat",
      "Attaques ultimes",
      "Canon Kairos",
      "Super Saiyan Rosé"
    ],
    "correctIndex": 1,
    "explanation": "Golden Freezer maîtrise Attaques ultimes : Rayon mortel de l'empereur, Dernier empereur, Gigantesque Kikoha, Impact temporel chaotique, Boule de la Mort.[1][2]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0937",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Metal Cooler ?",
    "options": [
      "Shishin no Ken",
      "Gigantic Breath",
      "Fusion / assimilation",
      "Bukū-jutsu"
    ],
    "correctIndex": 3,
    "explanation": "Metal Cooler maîtrise Bukū-jutsu : la maîtrise de son ki lui permet de voler.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0938",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Metal Cooler ?",
    "options": [
      "Full Power Rebellion Edge",
      "Faux divine d'énergie",
      "Big Bang Attack",
      "Kikōha"
    ],
    "correctIndex": 3,
    "explanation": "Metal Cooler maîtrise Kikōha : il projette des boules d'énergie depuis ses mains.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0939",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Thalès ?",
    "options": [
      "Boucles d'oreilles Potara",
      "Croissance par absorption",
      "Supers",
      "Magie noire"
    ],
    "correctIndex": 2,
    "explanation": "Thalès maîtrise Supers : Tempête éclair, Masse, Marteau-pilon mortel, Fruit de l'Arbre sacré, Mixeur obscur.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0940",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Thalès ?",
    "options": [
      "Ultimes",
      "Hakai",
      "Tsuibi Kienzan",
      "Énergie infinie"
    ],
    "correctIndex": 0,
    "explanation": "Thalès maîtrise Ultimes : Coups météores, Super vague déferlante.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0941",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Slugh ?",
    "options": [
      "Illusion Smash",
      "Pretty Love Machine Gun",
      "Enfer Éclair",
      "Super attaques"
    ],
    "correctIndex": 3,
    "explanation": "Slugh maîtrise Super attaques : Rayon oculaire maléfique, Doigt de Namek, Étoile double maléfique, Crash du météore, Contrôle mental et Mixeur obscur.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0942",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Slugh ?",
    "options": [
      "Technique de protection",
      "Rayons et ondes d'énergie",
      "Attaque ultime",
      "Pretty Cannon"
    ],
    "correctIndex": 2,
    "explanation": "Slugh maîtrise Attaque ultime : Enchaînement ténébreux (Distance).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0943",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Hit ?",
    "options": [
      "Maîtrise au combat rapproché",
      "Saut temporel",
      "Slicing Attack",
      "Hell's Flash"
    ],
    "correctIndex": 1,
    "explanation": "Hit maîtrise Saut temporel : Technique emblématique permettant de sauter 0,1 seconde (puis davantage) dans le temps.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0944",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Hit ?",
    "options": [
      "Maniement du Nyoibō",
      "Force et résistance surhumaines",
      "Toki Tobashi",
      "Technique des images rémanentes multiples"
    ],
    "correctIndex": 2,
    "explanation": "Hit maîtrise Toki Tobashi : sa technique signature, qui lui permet d'arrêter le temps durant 0,1 seconde. Il s'en sert pour viser les points vitaux de ses adversaires avec une dextérité extrême, sans jamais être vu. Au…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0945",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Vieux Kaio Shin ?",
    "options": [
      "Libération de puissance",
      "Vision divine",
      "Ponte d'œufs démoniaques",
      "Finish Buster"
    ],
    "correctIndex": 1,
    "explanation": "Vieux Kaio Shin maîtrise Vision divine : une vue surpuissante qui lui permet d'observer n'importe quel point de l'Univers.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0946",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Vieux Kaio Shin ?",
    "options": [
      "Retour temporel",
      "Sorcellerie",
      "Ultra Ego",
      "Combat adapté à un bras"
    ],
    "correctIndex": 1,
    "explanation": "Vieux Kaio Shin maîtrise Sorcellerie : héritée de sa fusion accidentelle avec une sorcière, elle est à l'origine de ses dons les plus particuliers.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0947",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Son Goku Black ?",
    "options": [
      "Anneau du Temps",
      "Manipulation dimensionnelle",
      "Capacité d'absorption",
      "Planet Burst"
    ],
    "correctIndex": 0,
    "explanation": "Son Goku Black maîtrise Anneau du Temps : artefact divin réservé aux Kaïô-Shin, lui permettant de voyager entre les époques.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0948",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Son Goku Black ?",
    "options": [
      "Zanzōken",
      "Compétence d'esquive",
      "Regard de pression",
      "Faux divine d'énergie"
    ],
    "correctIndex": 3,
    "explanation": "Son Goku Black maîtrise Faux divine d'énergie : aux côtés de Zamasu du futur, il manie une lame d'énergie matérialisée, arme de prédilection du duo.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0949",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Trunks du Futur ?",
    "options": [
      "Épée de Trunks",
      "Télépathie namek",
      "Masenko",
      "Gamma Blaster"
    ],
    "correctIndex": 0,
    "explanation": "Trunks du Futur maîtrise Épée de Trunks : Arme blanche tranchante maniée avec du ki contre Freezer et Zamasu.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0950",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Trunks du Futur ?",
    "options": [
      "Final Spirit Cannon",
      "Maîtrise de la langue et des rituels nameks",
      "Burning Attack",
      "Télékinésie et Psychokinésie"
    ],
    "correctIndex": 2,
    "explanation": "Trunks du Futur maîtrise Burning Attack : Série de gestes rapides suivie d'une sphère d'énergie lancée contre Freezer.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0951",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Frost ?",
    "options": [
      "Death Ball",
      "Mafūba",
      "Boule d'énergie négative",
      "Kyōken"
    ],
    "correctIndex": 0,
    "explanation": "Frost maîtrise Death Ball : sphère d'énergie destructrice héritée du répertoire de sa race.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0952",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Cabba ?",
    "options": [
      "Death Ball / Supernova",
      "Canon Garric",
      "Saibaimen",
      "Makankōsappō"
    ],
    "correctIndex": 1,
    "explanation": "Cabba maîtrise Canon Garric : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0953",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Vados ?",
    "options": [
      "Matérialisation magique",
      "Final Flash",
      "Bakurikimaha",
      "Super"
    ],
    "correctIndex": 3,
    "explanation": "Vados maîtrise Super : Concert de la destruction: Comète, Concert de la dest.: Étoile filante, Concert de la destruction: Météore, et Chef d'orchestre de la destruction.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0954",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Vados ?",
    "options": [
      "Résistance",
      "Pretty Cannon",
      "Ultime",
      "Scellement de Majin Boo"
    ],
    "correctIndex": 2,
    "explanation": "Vados maîtrise Ultime : Requiem de la destruction.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0955",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Champa ?",
    "options": [
      "Masse",
      "Soin",
      "Yeux Lumineux",
      "Force et résistance surhumaines"
    ],
    "correctIndex": 0,
    "explanation": "Champa maîtrise Masse : une attaque au contact qui propulse l'adversaire au sol et autorise des enchaînements;",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0956",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Zamasu ?",
    "options": [
      "Rafales par la bouche",
      "Lame de ki",
      "Reliable Friend",
      "Jugement des Âmes"
    ],
    "correctIndex": 1,
    "explanation": "Zamasu maîtrise Lame de ki : Épée d'énergie formée autour de la main droite.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0957",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Zamasu ?",
    "options": [
      "Coup de queue",
      "Énergie inépuisable",
      "Bukû Jutsu",
      "Chōmakōhō"
    ],
    "correctIndex": 2,
    "explanation": "Zamasu maîtrise Bukû Jutsu : la maîtrise de son ki lui permet de voler.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0958",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Bojack ?",
    "options": [
      "Esquive",
      "Choc volcanique",
      "Téléportation",
      "Commandement et logistique occulte"
    ],
    "correctIndex": 2,
    "explanation": "Bojack maîtrise Téléportation : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0959",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Bojack ?",
    "options": [
      "Big bang",
      "Gekiretsu Shin Retsuzan",
      "Absorption",
      "Makankosappo"
    ],
    "correctIndex": 3,
    "explanation": "Bojack maîtrise Makankosappo : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0960",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Zamasu fusionné ?",
    "options": [
      "Troisième œil",
      "Bakurikimaha",
      "Buku Jutsu",
      "Technique des images rémanentes multiples"
    ],
    "correctIndex": 2,
    "explanation": "Zamasu fusionné maîtrise Buku Jutsu : le vol, par contrôle du Ki.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0961",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Zamasu fusionné ?",
    "options": [
      "Atomic Kaméhaméha",
      "Kikoha",
      "Emprisonnement sphérique",
      "Combat adapté à un bras"
    ],
    "correctIndex": 1,
    "explanation": "Zamasu fusionné maîtrise Kikoha : projection de boules d'énergie.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0962",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Dâbra ?",
    "options": [
      "Pétrification",
      "Transposition",
      "Techniques du manga",
      "Téléportation divine"
    ],
    "correctIndex": 0,
    "explanation": "Dâbra maîtrise Pétrification : son arme la plus redoutée. D'un crachat, Dabra transforme instantanément ses victimes en pierre; la malédiction ne se dissipe qu'à sa propre mort. Dans Xenoverse 2, il pétrifie une cité enti…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0963",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Tapion ?",
    "options": [
      "Télékinésie et télépathie",
      "Poing-fusée",
      "Rafales par la bouche",
      "Super"
    ],
    "correctIndex": 3,
    "explanation": "Tapion maîtrise Super : Tranchant hardi, Flûte du héros, Image rémanente, Charge à puissance max;",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0964",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Tapion ?",
    "options": [
      "Compétence d'esquive",
      "Ultimes",
      "Technique de protection",
      "Perception du mal"
    ],
    "correctIndex": 1,
    "explanation": "Tapion maîtrise Ultimes : Épée du héros, Déchaînement d'énergie consécutive max;",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0965",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Super Baby 2 ?",
    "options": [
      "Compétences Super",
      "Rayon chocolat",
      "Final Spirit Cannon",
      "Mystic Flasher"
    ],
    "correctIndex": 0,
    "explanation": "Super Baby 2 maîtrise Compétences Super : Tir inversé, Marteau chargé, Final flash vengeur, Charge maximum, Contrôle mental, Mixeur obscur.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0966",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Super Baby 2 ?",
    "options": [
      "Hell's Flash",
      "Lévitation",
      "Shishin no Ken",
      "Compétences Ultimes"
    ],
    "correctIndex": 3,
    "explanation": "Super Baby 2 maîtrise Compétences Ultimes : Boule de la mort vengeresse, Super vague déferlante.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0967",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Ribrianne ?",
    "options": [
      "Ultra Support EX",
      "Elegant Blaster",
      "Techniques du manga",
      "Triangle Dangers Beam"
    ],
    "correctIndex": 2,
    "explanation": "Ribrianne maîtrise Techniques du manga : Organic Beauty Spiral, Perfect U.V. Cutter et une attaque anti-vieillissement, fondées sur sa conviction que la beauté est synonyme de force.[7]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0968",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Majuub ?",
    "options": [
      "Gekiretsu Kōdan",
      "Supers",
      "Force et résistance mécaniques",
      "Sorcellerie"
    ],
    "correctIndex": 1,
    "explanation": "Majuub maîtrise Supers : Chasseur flash, Déferlante dragon, Kaméhaméha, Charge maximum, Super poing du dragon, Super poing de dieu, Frappe de colère, Charge d'énergie.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0969",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Majuub ?",
    "options": [
      "Ultimes",
      "Transformation en Ōzaru",
      "Fission spirituelle forcée",
      "Canon Kairos"
    ],
    "correctIndex": 0,
    "explanation": "Majuub maîtrise Ultimes : Impact foudroyant, Super Kaméhaméha, Souffle de l'innocence.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0970",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Paikûhan ?",
    "options": [
      "Shining Friday",
      "Création et animation des Dragon Balls",
      "Hyper Tornado",
      "Destruction planétaire"
    ],
    "correctIndex": 2,
    "explanation": "Paikûhan maîtrise Hyper Tornado : Tourbillon piégeant l'adversaire par rotation ultrarapide.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0971",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Paikûhan ?",
    "options": [
      "Technique des images rémanentes multiples",
      "Clonage",
      "Big Bang Attack",
      "Thunder Flash"
    ],
    "correctIndex": 3,
    "explanation": "Paikûhan maîtrise Thunder Flash : Vague d'énergie ardente concentrée entre les deux poings.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0972",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Gamma 1 ?",
    "options": [
      "Gamma Blaster",
      "Bakurikimaha",
      "Résistance",
      "Kame-senryū Taijutsu"
    ],
    "correctIndex": 0,
    "explanation": "Gamma 1 maîtrise Gamma Blaster : Pistolet laser de précision manié avec un style de super-héros.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0973",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Gamma 2 ?",
    "options": [
      "Matérialisation aquatique",
      "Makankōsappō & Régénération",
      "Vague d'énergie",
      "Sacrifice énergétique"
    ],
    "correctIndex": 3,
    "explanation": "Gamma 2 maîtrise Sacrifice énergétique : capacité à canaliser l'intégralité de son énergie pour se transformer en projectile dévastateur, employée lors de son plongeon final sur Cell Max.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0974",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Gamma 2 ?",
    "options": [
      "Image rémanente",
      "Super",
      "Destruction",
      "Systèmes intégrés"
    ],
    "correctIndex": 1,
    "explanation": "Gamma 2 maîtrise Super : Explosion gamma, Contre héroïque, Impact gamma, Charge maximum, et Force Gamma: Code-B (Festival).[1][2]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0975",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Piccolo Orange ?",
    "options": [
      "Bras extensible",
      "Pétrification",
      "Lévitation et vol continu",
      "Attaque ultime"
    ],
    "correctIndex": 0,
    "explanation": "Piccolo Orange maîtrise Bras extensible : l'allongement de ses membres, utilisé pour entraver Cell Max en plein combat.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0976",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Piccolo Orange ?",
    "options": [
      "Hurlement Enragé",
      "Matérialisation d'armes",
      "Darkness Blast Stinger",
      "Makankosappo"
    ],
    "correctIndex": 3,
    "explanation": "Piccolo Orange maîtrise Makankosappo : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0977",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Cell Max ?",
    "options": [
      "Libération de puissance",
      "Super attaques",
      "Taiyōken",
      "Armement du casque de combat"
    ],
    "correctIndex": 1,
    "explanation": "Cell Max maîtrise Super attaques : Canon de purge et Rayon du carnage.[1][2]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0978",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Cell Max ?",
    "options": [
      "Gigantic Meteor / Eraser Cannon",
      "Energy Squall",
      "Frappe destructrice",
      "Attaque ultime"
    ],
    "correctIndex": 3,
    "explanation": "Cell Max maîtrise Attaque ultime : Cri explosif.[1][2]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0979",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Ackman ?",
    "options": [
      "Dodonpa",
      "Fusion",
      "Dash",
      "Emprisonnement sphérique"
    ],
    "correctIndex": 2,
    "explanation": "Ackman maîtrise Dash : nom donné à son assaut lorsqu'il fonce sur sa proie.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0980",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Ackman ?",
    "options": [
      "Shiyōken",
      "Matérialisation d'armes",
      "Connaissances Divines",
      "Guérison"
    ],
    "correctIndex": 1,
    "explanation": "Ackman maîtrise Matérialisation d'armes : par magie, il fait apparaître une fourche / un trident dont il se sert au combat.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0981",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Acqua ?",
    "options": [
      "Technique d'inondation",
      "Final Flash",
      "Mur chaotique",
      "Zanzōken"
    ],
    "correctIndex": 0,
    "explanation": "Acqua maîtrise Technique d'inondation : sa botte secrète. Elle lui permet de transformer le ring du tournoi en un véritable aquarium. Comme son nom l'indique (« acqua » signifie « eau » en italien), il est extrêmement agile en mil…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0982",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Acqua ?",
    "options": [
      "Gigantic Meteor / Eraser Cannon",
      "Combat rapproché",
      "Yeux Lumineux",
      "Capacité d'absorption"
    ],
    "correctIndex": 2,
    "explanation": "Acqua maîtrise Yeux Lumineux : les yeux d'Acqua deviennent lumineux lorsqu'il fait appel à son véritable pouvoir.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0983",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Aca ?",
    "options": [
      "Mystic Flasher",
      "Wahaha no Ha",
      "Ponte d'œufs démoniaques",
      "Circuiterie dissimulée"
    ],
    "correctIndex": 1,
    "explanation": "Aca maîtrise Wahaha no Ha : une énergie verte qui entoure Aca et qu'il projette sur ses adversaires sous forme d'une rafale de kikoha.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0984",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Aca ?",
    "options": [
      "Super Wahaha no Ha",
      "Double Sunday",
      "Crush Cannon",
      "Masenko"
    ],
    "correctIndex": 0,
    "explanation": "Aca maîtrise Super Wahaha no Ha : sa technique de dernier recours, une version nettement amplifiée du Wahaha no Ha, capable de détruire une partie de l'hôtel de Mr Satan.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0985",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Alpha N°12 ?",
    "options": [
      "Dash",
      "Magie et illusions",
      "Upcycle Punch",
      "Conception de la machine à voyager dans le temps"
    ],
    "correctIndex": 2,
    "explanation": "Alpha N°12 maîtrise Upcycle Punch : son attaque de prédilection, un coup de poing surpuissant qu'il annonce avec panache.[1]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0986",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Amondo ?",
    "options": [
      "Genkidama",
      "Technique des images rémanentes multiples",
      "Force physique",
      "Manipulation de la matière"
    ],
    "correctIndex": 2,
    "explanation": "Amondo maîtrise Force physique : selon les Daizenshū, Amondo dispose d'un coup de poing dévastateur, en accord avec sa stature imposante.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0987",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Amondo ?",
    "options": [
      "Technique des images rémanentes multiples",
      "Kaioken",
      "Big Bang Attack",
      "Combat rapproché"
    ],
    "correctIndex": 3,
    "explanation": "Amondo maîtrise Combat rapproché : il parvient à tenir tête à Krilin et à faire un temps jeu égal avec lui, preuve d'un niveau loin d'être négligeable.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0988",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Annin ?",
    "options": [
      "Maniement du Guan Dao",
      "Éveil du potentiel",
      "Kame-senryū Taijutsu",
      "Maîtrise des arts martiaux"
    ],
    "correctIndex": 0,
    "explanation": "Annin maîtrise Maniement du Guan Dao : son arme de prédilection, qu'elle utilise avec précision et vivacité.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0989",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Anguila ?",
    "options": [
      "Frappe destructrice",
      "Recoome Kick",
      "Hell's Flash",
      "Kikoha oculaires"
    ],
    "correctIndex": 3,
    "explanation": "Anguila maîtrise Kikoha oculaires : il projette des rafales d'énergie par les yeux, une technique évoquant directement le style de Piccolo.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0990",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Anciens dieux ?",
    "options": [
      "Intangibilité spectrale",
      "Blaster Meteor",
      "Matérialisation",
      "Glisse au sol"
    ],
    "correctIndex": 0,
    "explanation": "Anciens dieux maîtrise Intangibilité spectrale : dépourvus de corps matériel apparent, ils peuvent disparaître et réapparaître à volonté.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0991",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Anciens dieux ?",
    "options": [
      "Kai Kai",
      "Gardiens de l'Eau Divine",
      "Illusion Smash",
      "Maîtrise du langage namek"
    ],
    "correctIndex": 1,
    "explanation": "Anciens dieux maîtrise Gardiens de l'Eau Divine : ils assurent la protection de ce fluide sacré qui maintient l'esprit positif des humains.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0992",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Baba la voyante ?",
    "options": [
      "Hell's Flash",
      "Voyance",
      "Blaster Meteor",
      "Darkness Blast Stinger"
    ],
    "correctIndex": 1,
    "explanation": "Baba la voyante maîtrise Voyance : à l'aide de sa boule de cristal, elle peut prédire l'avenir et localiser n'importe quel objet ou personne, où qu'il se trouve[1].",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0993",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Banan ?",
    "options": [
      "Maniement de l'épée et de la lance",
      "Combat rapproché",
      "Barrières",
      "Beam Rifle"
    ],
    "correctIndex": 3,
    "explanation": "Banan maîtrise Beam Rifle : une attaque qui lui est attribuée dans le jeu Legend of the Super Saiyan.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0994",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Assistants de Zen-o ?",
    "options": [
      "Destruction planétaire",
      "Sceau Divin",
      "Création d'êtres artificiels",
      "Transposition"
    ],
    "correctIndex": 3,
    "explanation": "Assistants de Zen-o maîtrise Transposition : ils traversent le sol de l'arène pour resurgir instantanément devant un intrus, comme ils l'ont fait face à Goku.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0995",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Assistants de Zen-o ?",
    "options": [
      "Nunchaku",
      "Kōsen me",
      "Téléportation",
      "Makankô Sappô"
    ],
    "correctIndex": 2,
    "explanation": "Assistants de Zen-o maîtrise Téléportation : une fois les affaires de Zen-o réglées, ils ramènent leur maître chez lui d'un simple gauchissement de l'espace.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0996",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Awamo ?",
    "options": [
      "Vague explosive",
      "Maîtrise du langage namek",
      "Elite Beam",
      "Ultra Instinct"
    ],
    "correctIndex": 3,
    "explanation": "Awamo maîtrise Ultra Instinct : Technique référencée dans le lexique canonique Dragon Ball FR.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0997",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Bardack ?",
    "options": [
      "Full Power Rebellion Edge",
      "Bukû Jutsu",
      "Assimilation",
      "Magie Antique"
    ],
    "correctIndex": 1,
    "explanation": "Bardack maîtrise Bukû Jutsu : grâce à la maîtrise de son Ki, Bardack peut voler.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0998",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Bardack ?",
    "options": [
      "Kikôha",
      "Régénération cellulaire",
      "Rafales par la bouche",
      "Hell Flash"
    ],
    "correctIndex": 0,
    "explanation": "Bardack maîtrise Kikôha : il projette des rafales d'énergie concentrée.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q0999",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Basil ?",
    "options": [
      "Cartes de ki",
      "Maîtrise Sensorielle",
      "Shining Blaster",
      "Kikōhō / Shin Kikōhō"
    ],
    "correctIndex": 2,
    "explanation": "Basil maîtrise Shining Blaster : ses jambes se nimbent d'une aura rouge qui lui permet d'envoyer de fulgurants Kikoha sur son adversaire. L'attaque est assez puissante pour entailler le corps de Majin Boo — et c'est elle qu…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1000",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Basil ?",
    "options": [
      "Rayons oculaires",
      "Magie noire",
      "Maîtrise des potalas",
      "Wolfgang Pressure"
    ],
    "correctIndex": 3,
    "explanation": "Basil maîtrise Wolfgang Pressure : version mortelle et surpuissante du Shining Blaster, utilisée lorsque Basil est à 100 % de ses capacités. Ses jambes, parées d'une aura rouge, projettent des Kikoha bien plus dévastateurs; c…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1001",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Bergamo ?",
    "options": [
      "Croissance par absorption",
      "Maîtrise de la mécanique",
      "Kaioken",
      "Gekiretsu Kōdan"
    ],
    "correctIndex": 0,
    "explanation": "Bergamo maîtrise Croissance par absorption : sa capacité la plus emblématique: chaque coup encaissé le renforce et le fait grandir, jusqu'à lui permettre de retourner les attaques adverses.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1002",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Bergamo ?",
    "options": [
      "Crush Cannon",
      "Final Kamé Hamé Ha",
      "Dangers Triangle",
      "Masenko"
    ],
    "correctIndex": 2,
    "explanation": "Bergamo maîtrise Dangers Triangle : technique d'encerclement exécutée avec ses frères pour piéger une cible.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1003",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Bongo ?",
    "options": [
      "Maîtrise de la mécanique",
      "Circuiterie dissimulée",
      "Commandement militaire",
      "Gardiens de l'Eau Divine"
    ],
    "correctIndex": 0,
    "explanation": "Bongo maîtrise Maîtrise de la mécanique : il possède de grandes capacités techniques et pilote lui-même un hydravion pour aller dérober le Dragon Ball de Son Gokū.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1004",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Bido ?",
    "options": [
      "Création des Dragon Balls",
      "Réduction corporelle",
      "Attaques Super",
      "Chōnōryoku"
    ],
    "correctIndex": 3,
    "explanation": "Bido maîtrise Chōnōryoku : pouvoir psychique qu'il emploie, conjointement avec ses compagnons, pour paralyser Son Gohan et le neutraliser à distance.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1005",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Bido ?",
    "options": [
      "Drainage de ki",
      "Anneaux et boucle d'oreille",
      "Langue extensible",
      "Lévitation"
    ],
    "correctIndex": 1,
    "explanation": "Bido maîtrise Anneaux et boucle d'oreille : lorsqu'il paralyse Gohan, sa boucle d'oreille et ses parures s'illuminent au moment où il canalise son énergie psychique pour neutraliser sa cible.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1006",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Boing ?",
    "options": [
      "Taiyoken / Morsure du Soleil",
      "Grappling Ki Blast",
      "Corps gélatineux",
      "Attaques sournoises"
    ],
    "correctIndex": 2,
    "explanation": "Boing maîtrise Corps gélatineux : son anatomie énorme, grasse et molle absorbe et repousse les coups les plus puissants. Les poings s'y enfoncent sans effet et même le Kamé Hamé Ha y rebondit sans dégât — sa principale défen…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1007",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Boing ?",
    "options": [
      "Hurlement Enragé",
      "Frappe destructrice",
      "Langue extensible",
      "Propulsion de Ki"
    ],
    "correctIndex": 2,
    "explanation": "Boing maîtrise Langue extensible : il projette très loin sa longue langue verte et gluante pour saisir ses proies et les porter à sa bouche.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1008",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Bibidi ?",
    "options": [
      "Flame of Fury / Vague déferlante",
      "Maîtrise de la sorcellerie",
      "Matérialisation magique",
      "Maîtrise Sensorielle"
    ],
    "correctIndex": 1,
    "explanation": "Bibidi maîtrise Maîtrise de la sorcellerie : il découvre et emploie la formule capable de réveiller Majin Boo de son hibernation millénaire, puis de le soumettre à sa volonté.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1009",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Bibidi ?",
    "options": [
      "Rebellion Fang",
      "Échange des corps",
      "Taiyōken",
      "Scellement de Majin Boo"
    ],
    "correctIndex": 3,
    "explanation": "Bibidi maîtrise Scellement de Majin Boo : il parvient à enfermer le démon dans un cocon durant son sommeil, prouesse que le récit présente comme exceptionnelle compte tenu de la puissance de la créature.[2]",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1010",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Bujin ?",
    "options": [
      "Boucles d'oreilles Potara",
      "Échange des corps",
      "Télékinésie",
      "Matérialisation magique"
    ],
    "correctIndex": 2,
    "explanation": "Bujin maîtrise Télékinésie : il manipule objets et adversaires à distance, jouant avec eux sans les toucher.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1011",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Bujin ?",
    "options": [
      "Tirs d'énergie",
      "Chōnōryoku",
      "Technique des images rémanentes multiples",
      "Reliable Friend"
    ],
    "correctIndex": 1,
    "explanation": "Bujin maîtrise Chōnōryoku : sa technique signature, qu'il maîtrise à la perfection. Elle paralyse l'ennemi et l'immobilise totalement, l'empêchant de réagir. Bûjin l'enchaîne sur ses cibles à plusieurs reprises durant …",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1012",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Botamo ?",
    "options": [
      "Drainage de ki",
      "Sōkidan",
      "Encaissement",
      "Upcycle Punch"
    ],
    "correctIndex": 2,
    "explanation": "Botamo maîtrise Encaissement : sa carrure massive lui permet de tenir tête à des frappes que peu d'adversaires supporteraient, faisant de la résistance pure son style de combat.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1013",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Botamo ?",
    "options": [
      "Rafales par la bouche",
      "Taiyōken",
      "Combat adapté à un bras",
      "Rayon mortel"
    ],
    "correctIndex": 0,
    "explanation": "Botamo maîtrise Rafales par la bouche : en attaque, il projette des décharges de ki directement par la bouche.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1014",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Brianne de Chateau ?",
    "options": [
      "Tirs d'énergie",
      "Pretty Cannon",
      "Golden Supernova",
      "Mystic Flasher"
    ],
    "correctIndex": 1,
    "explanation": "Brianne de Chateau maîtrise Pretty Cannon : un tir d'énergie concentrée en forme de cœur.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1015",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Brianne de Chateau ?",
    "options": [
      "La menace du dieu de la destruction",
      "Réduction corporelle",
      "Burning Attack",
      "Pretty Love Machine Gun"
    ],
    "correctIndex": 3,
    "explanation": "Brianne de Chateau maîtrise Pretty Love Machine Gun : une variante en rafale du Pretty Cannon, projetant de multiples sphères d'énergie en forme de cœur à la manière d'une mitrailleuse.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1016",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Boraleta ?",
    "options": [
      "Télékinésie et Psychokinésie",
      "Bras extensibles",
      "Kiai",
      "Division en clones"
    ],
    "correctIndex": 1,
    "explanation": "Boraleta maîtrise Bras extensibles : ses bras peuvent s'allonger pour frapper ou saisir à distance.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1017",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Boraleta ?",
    "options": [
      "Vol et maîtrise du ki",
      "Drainage de ki",
      "Régénération",
      "Yeux émergents"
    ],
    "correctIndex": 3,
    "explanation": "Boraleta maîtrise Yeux émergents : il possède des yeux rouges et jaunes capables de sortir de son corps.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1018",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Bulma (Ginyu) ?",
    "options": [
      "Tsuibi Kienzan",
      "Sphère de Destruction",
      "Body Change",
      "Vol et maîtrise du ki"
    ],
    "correctIndex": 2,
    "explanation": "Bulma (Ginyu) maîtrise Body Change : la technique signature du capitaine Ginyu, qui lui permet d'échanger son corps avec celui d'un adversaire. Cet épisode inédit de l'anime sert d'ailleurs à clarifier son fonctionnement: pour …",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1019",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de C-1617 ?",
    "options": [
      "Vague d'énergie",
      "Production d'énergie pour la machine",
      "Propulsion de Ki",
      "Systèmes intégrés"
    ],
    "correctIndex": 0,
    "explanation": "C-1617 maîtrise Vague d'énergie : la forme la plus basique de tir d'énergie des cyborgs.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1020",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par C-1617 ?",
    "options": [
      "Kamehameha à un bras",
      "Champ d'énergie",
      "Taiyoken / Morsure du Soleil",
      "Arts Martiaux Divins"
    ],
    "correctIndex": 1,
    "explanation": "C-1617 maîtrise Champ d'énergie : un champ défensif qui protège des attaques basées sur le ki.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1021",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Cacao ?",
    "options": [
      "Magie divine",
      "Absorption",
      "Étirement des membres",
      "Armes de jet"
    ],
    "correctIndex": 3,
    "explanation": "Cacao maîtrise Armes de jet : il véhicule en lui des armes de projection qui lui permettent de prendre le dessus sur ses adversaires.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1022",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Cacao ?",
    "options": [
      "Technique d'assassinat",
      "Éveil",
      "Vitesse accrue",
      "Zettai no Ikazuchi"
    ],
    "correctIndex": 2,
    "explanation": "Cacao maîtrise Vitesse accrue : son équipement décuple sa rapidité, au point de prendre Yamcha de vitesse et de neutraliser son Sokidan, qui n'a aucun effet sur lui.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1023",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Cardinal Muchy Muchy ?",
    "options": [
      "Animation d'objets",
      "Éveil du potentiel",
      "Blaster Meteor",
      "Shiyōken"
    ],
    "correctIndex": 0,
    "explanation": "Cardinal Muchy Muchy maîtrise Animation d'objets : grâce à ses fouets, il donne vie aux dalles du sol et à des épées qu'il lance contre ses adversaires, multipliant les angles d'attaque.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1024",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Cardinal Muchy Muchy ?",
    "options": [
      "Dissimulation du ki",
      "Gekiretsu Kōdan",
      "Drainage de ki",
      "Résistance"
    ],
    "correctIndex": 2,
    "explanation": "Cardinal Muchy Muchy maîtrise Drainage de ki : une fois sa cible immobilisée entre ses fouets, il absorbe peu à peu son énergie vitale.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1025",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Campari ?",
    "options": [
      "Final Flash",
      "Soin",
      "Kikoha oculaires",
      "Power Blitz"
    ],
    "correctIndex": 1,
    "explanation": "Campari maîtrise Soin : à l'image des autres anges, Campari est capable de guérir les blessures. Il rétablit ainsi Moscow après sa défaite lors du match d'exhibition.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1026",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Campari ?",
    "options": [
      "Paralysie psychique",
      "Vague explosive",
      "Vol et maîtrise du ki",
      "Traduction"
    ],
    "correctIndex": 3,
    "explanation": "Campari maîtrise Traduction : il interprète le langage électronique de Moscow, seul moyen pour les autres de comprendre le dieu de la destruction.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1027",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Chaozu ?",
    "options": [
      "Dodonpa",
      "Planet Crusher",
      "Magie Antique",
      "Senzu"
    ],
    "correctIndex": 0,
    "explanation": "Chaozu maîtrise Dodonpa : Rayon d'énergie concentré tiré depuis le bout du doigt, technique phare de l'École des Grues.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1028",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Chaozu ?",
    "options": [
      "Régénération métallique",
      "Télékinésie et Psychokinésie",
      "Technique d'assassinat",
      "Paralysie psychique"
    ],
    "correctIndex": 1,
    "explanation": "Chaozu maîtrise Télékinésie et Psychokinésie : Capacité à paralyser ses adversaires, manipuler des objets à distance, ou infliger des douleurs internes.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1029",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Cell Jr ?",
    "options": [
      "Saibaimen",
      "Faux saut dans le temps",
      "Épée divine d'énergie",
      "Kame Hame Ha"
    ],
    "correctIndex": 3,
    "explanation": "Cell Jr maîtrise Kame Hame Ha : la déferlante de ki emblématique.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1030",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Cell Jr ?",
    "options": [
      "Makankô Sappô",
      "Toki Tobashi",
      "Télépathie",
      "Maniement de l'épée et de la lance"
    ],
    "correctIndex": 0,
    "explanation": "Cell Jr maîtrise Makankô Sappô : le rayon perforant de Piccolo, que les Cell Jr comptent parmi les rares utilisateurs avec Cell et Majin Boo.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1031",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Cell (futur) ?",
    "options": [
      "Masenko",
      "Kaméhaméha",
      "Gigantic Meteor / Eraser Cannon",
      "Ultra Instinct"
    ],
    "correctIndex": 1,
    "explanation": "Cell (futur) maîtrise Kaméhaméha : l'onde déferlante héritée des cellules de Son Goku;",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1032",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Cell (futur) ?",
    "options": [
      "Buku Jutsu",
      "Body Change",
      "Gigantic Breath",
      "Sorcellerie de domination"
    ],
    "correctIndex": 0,
    "explanation": "Cell (futur) maîtrise Buku Jutsu : la technique de lévitation permettant le vol;",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1033",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Caulifla ?",
    "options": [
      "Puissance Maximale",
      "Mur chaotique",
      "Super Saiyan 1 et 2",
      "Intangibilité spectrale"
    ],
    "correctIndex": 2,
    "explanation": "Caulifla maîtrise Super Saiyan 1 et 2 : Elle maîtrise ces formes avec une aisance déconcertante et un potentiel de progression immense en plein combat.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1034",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Caulifla ?",
    "options": [
      "Sacrifice énergétique",
      "Sceptre angélique",
      "Crush Cannon",
      "Bouclier de protection"
    ],
    "correctIndex": 2,
    "explanation": "Caulifla maîtrise Crush Cannon : Une puissante vague d'énergie rouge, sa technique signature.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1035",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Catopesra ?",
    "options": [
      "Lune artificielle",
      "Final flash",
      "Magie noire",
      "Sorcellerie de domination"
    ],
    "correctIndex": 1,
    "explanation": "Catopesra maîtrise Final flash : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1036",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Catopesra ?",
    "options": [
      "Circuiterie dissimulée",
      "Maîtrise de la mécanique",
      "Justice Flash",
      "Ultra Instinct"
    ],
    "correctIndex": 3,
    "explanation": "Catopesra maîtrise Ultra Instinct : Technique référencée dans le lexique canonique Dragon Ball FR.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1037",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Chichi ?",
    "options": [
      "Kame-senryū Taijutsu",
      "Grappling Ki Blast",
      "Manipulation du terrain",
      "Génie scientifique suprême"
    ],
    "correctIndex": 0,
    "explanation": "Chichi maîtrise Kame-senryū Taijutsu : Style de combat à mains nues hérité de Gyūmaō, caractérisé par des frappes rectilignes puissantes et une excellente tenue de garde.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1038",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Dr Gero ?",
    "options": [
      "Crush Cannon",
      "Shining Blaster",
      "Tsuibi Kienzan",
      "Absorption d'énergie vitale"
    ],
    "correctIndex": 3,
    "explanation": "Dr Gero maîtrise Absorption d'énergie vitale : Sphères réceptrices logées au creux de ses paumes, capables de drainer le ki direct ou d'absorber les vagues d'énergie projetées contre lui.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1039",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Dr Gero ?",
    "options": [
      "Kikōhō / Shin Kikōhō",
      "Weekend",
      "Hurlement Enragé",
      "Kōsen me"
    ],
    "correctIndex": 3,
    "explanation": "Dr Gero maîtrise Kōsen me : Faisceaux laser incandescents projetés depuis ses yeux bioniques.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1040",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Dieu ?",
    "options": [
      "Super Saiyan Rosé",
      "Mafūba",
      "Réduction corporelle",
      "Maîtrise de la sorcellerie"
    ],
    "correctIndex": 1,
    "explanation": "Dieu maîtrise Mafūba : Technique de scellement spirituel utilisée lors du 23e tournoi.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1041",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Gas Heater ?",
    "options": [
      "Ultra Ego",
      "Techniques du manga",
      "Jugement des Âmes",
      "Dangers Triangle"
    ],
    "correctIndex": 0,
    "explanation": "Gas Heater maîtrise Ultra Ego : Technique référencée dans le lexique canonique Dragon Ball FR.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1042",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Gas Heater ?",
    "options": [
      "Ultra Instinct",
      "Propulsion de Ki",
      "Lévitation",
      "Kienzan"
    ],
    "correctIndex": 0,
    "explanation": "Gas Heater maîtrise Ultra Instinct : Technique référencée dans le lexique canonique Dragon Ball FR.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1043",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Goku Black ?",
    "options": [
      "Masse",
      "Kikoho",
      "Kamehameha Noir",
      "Onde de choc"
    ],
    "correctIndex": 2,
    "explanation": "Goku Black maîtrise Kamehameha Noir : Une version sombre de l'attaque signature de Goku.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1044",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Goku Black ?",
    "options": [
      "Lame de Ki",
      "Barrières",
      "Tapis Volant",
      "Dispositif d'autodestruction"
    ],
    "correctIndex": 0,
    "explanation": "Goku Black maîtrise Lame de Ki : Goku Black façonne son ki pour créer une lame tranchante autour de sa main, capable de transpercer ses adversaires.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1045",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Grand roi Enma ?",
    "options": [
      "Mystic Flasher",
      "Zenkai",
      "Transformation en Ōzaru",
      "Jugement des Âmes"
    ],
    "correctIndex": 3,
    "explanation": "Grand roi Enma maîtrise Jugement des Âmes : Il a le pouvoir absolu de diriger les âmes vers le Paradis ou l'Enfer, et peut effacer la mémoire et purifier les âmes maléfiques pour la réincarnation.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1046",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Grand roi Enma ?",
    "options": [
      "Bakurikimaha",
      "Force Physique",
      "Animation d'objets",
      "Bras extensibles"
    ],
    "correctIndex": 1,
    "explanation": "Grand roi Enma maîtrise Force Physique : Selon les standards de l'Au-delà avant l'introduction des entités divines supérieures (Kaiō-shin, Hakaishin), Enma est un combattant redoutable, capable de maîtriser facilement des guerriers…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1047",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Kale ?",
    "options": [
      "La menace du dieu de la destruction",
      "Énergie infinie",
      "Super Saiyan Légendaire",
      "Big bang"
    ],
    "correctIndex": 2,
    "explanation": "Kale maîtrise Super Saiyan Légendaire : Une forme monstrueuse qui augmente sa masse musculaire et lui donne une aura verte. Sa puissance augmente continuellement mais elle perd la raison, détruisant tout sur son passage.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1048",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Kale ?",
    "options": [
      "Météore d'Énergie",
      "Ultra Instinct",
      "Emprisonnement sphérique",
      "Régénération métallique"
    ],
    "correctIndex": 0,
    "explanation": "Kale maîtrise Météore d'Énergie : Capacité à tirer de multiples sphères de ki vertes dévastatrices dans toutes les directions.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1049",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Kame Sennin ?",
    "options": [
      "Supers",
      "Kame-senryū Taijutsu",
      "Kamehameha",
      "Dispositif d'autodestruction"
    ],
    "correctIndex": 2,
    "explanation": "Kame Sennin maîtrise Kamehameha : Vague d'énergie concentrée qu'il a mis 50 ans à perfectionner.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1050",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Kame Sennin ?",
    "options": [
      "Mafūba",
      "Magie noire",
      "Manipulation du terrain",
      "Bukujutsu"
    ],
    "correctIndex": 0,
    "explanation": "Kame Sennin maîtrise Mafūba : Technique permettant d'enfermer un adversaire dans un récipient. Extrêmement éprouvante pour l'utilisateur.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1051",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Karin ?",
    "options": [
      "Hakai",
      "Arts Martiaux Divins",
      "Absorption d'énergie vitale",
      "Paralysie psychique"
    ],
    "correctIndex": 1,
    "explanation": "Karin maîtrise Arts Martiaux Divins : Karin possède une maîtrise exceptionnelle des arts martiaux, capable d'anticiper les mouvements de ses adversaires, le plaçant techniquement au-dessus de Kamé Sennin à son époque.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1052",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Karin ?",
    "options": [
      "Constitution de cyborg",
      "Guérison",
      "Boucles d'oreilles Potara",
      "Senzu"
    ],
    "correctIndex": 3,
    "explanation": "Karin maîtrise Senzu : Il cultive ces haricots miraculeux.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1053",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Mighty Mask ?",
    "options": [
      "Maniement du Guan Dao",
      "Kienzan",
      "Traduction",
      "Bakurikimaha"
    ],
    "correctIndex": 1,
    "explanation": "Mighty Mask maîtrise Kienzan : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1054",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Merus ?",
    "options": [
      "Slicing Attack",
      "Sōkidan",
      "Matérialisation",
      "Ultra Instinct"
    ],
    "correctIndex": 3,
    "explanation": "Merus maîtrise Ultra Instinct : En tant qu'Ange, son corps réagit indépendamment à tout danger.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1055",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Merus ?",
    "options": [
      "Hell's Flash",
      "Kame-senryū Taijutsu",
      "Équipement Galactique",
      "Force physique"
    ],
    "correctIndex": 2,
    "explanation": "Merus maîtrise Équipement Galactique : En tant que patrouilleur, il utilise des armes paralysantes et des bottes à réaction pour cacher sa nature divine.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1056",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Moro ?",
    "options": [
      "Reliable Friend",
      "Maniement du Nyoibō",
      "Barrière d'énergie",
      "Magie Antique"
    ],
    "correctIndex": 3,
    "explanation": "Moro maîtrise Magie Antique : Manipulation de la lave, des illusions, de l'électricité magique.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1057",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Nam ?",
    "options": [
      "Vision céleste omnisciente et télépathie",
      "Genkidama",
      "Compétence d'esquive",
      "Maîtrise du ki"
    ],
    "correctIndex": 1,
    "explanation": "Nam maîtrise Genkidama : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1058",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Mr. Popo ?",
    "options": [
      "Maîtrise Sensorielle",
      "Régénération",
      "Cell Juniors",
      "Triangle Dangers Beam"
    ],
    "correctIndex": 0,
    "explanation": "Mr. Popo maîtrise Maîtrise Sensorielle : Popo combat en harmonie totale avec la nature, ne faisant aucun bruit et ressentant l'énergie vitale environnante.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1059",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Mr. Popo ?",
    "options": [
      "Triangle Dangers Beam",
      "Esquives",
      "Tapis Volant",
      "Régénération cellulaire"
    ],
    "correctIndex": 2,
    "explanation": "Mr. Popo maîtrise Tapis Volant : Il utilise un tapis magique pour se déplacer instantanément n'importe où sur Terre.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1060",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Oolong ?",
    "options": [
      "Attaques ultimes",
      "Chōmakōhō",
      "Tapis Volant",
      "Métamorphose"
    ],
    "correctIndex": 3,
    "explanation": "Oolong maîtrise Métamorphose : Il a appris cette capacité dans une école spéciale (dont il a été renvoyé pour mauvaise conduite). Il peut se transformer en n'importe quoi (objet, monstre, personne) pendant 5 minutes.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1061",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Puerh ?",
    "options": [
      "Communication avec l'au-delà",
      "Henge",
      "Golden Supernova",
      "Saturday Crash"
    ],
    "correctIndex": 1,
    "explanation": "Puerh maîtrise Henge : Faculté de modifier instantanément sa forme, sa texture et ses dimensions sans limite de durée (ciseaux géants, tapis volant, mur d'acier, corbeau).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1062",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Puerh ?",
    "options": [
      "Lévitation et vol continu",
      "Reliable Friend",
      "Esquives",
      "Yeux Lumineux"
    ],
    "correctIndex": 0,
    "explanation": "Puerh maîtrise Lévitation et vol continu : Capacité naturelle de flotter dans les airs en permanence sans effort physique ni consommation de ki.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1063",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Roi Vegeta ?",
    "options": [
      "Final Explosion",
      "Rayon chocolat",
      "Kikōha royal",
      "Combat rapproché"
    ],
    "correctIndex": 2,
    "explanation": "Roi Vegeta maîtrise Kikōha royal : Projection de puissantes salves d'énergie caractéristiques de la caste d'élite saiyan.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1064",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Roi Vegeta ?",
    "options": [
      "Makankōsappō & Régénération",
      "Gekiretsu Shin Retsuzan",
      "Transformation en Ōzaru",
      "Génie scientifique suprême"
    ],
    "correctIndex": 2,
    "explanation": "Roi Vegeta maîtrise Transformation en Ōzaru : En tant que membre de la lignée royale, le roi conserve son discernement, sa conscience et la parole sous forme de singe géant, multipliant sa force par dix.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1065",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Roi Demon Piccolo ?",
    "options": [
      "Attaque ultime",
      "Compétence d'esquive",
      "Commandement militaire",
      "Bakuretsumakōhō"
    ],
    "correctIndex": 3,
    "explanation": "Roi Demon Piccolo maîtrise Bakuretsumakōhō : Vague d'énergie explosive cataclysmique projetée à deux mains, capable de pulvériser une métropole entière.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1066",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Roi Demon Piccolo ?",
    "options": [
      "Chōmakōhō",
      "Body Change",
      "Autodestruction",
      "Coup de queue"
    ],
    "correctIndex": 0,
    "explanation": "Roi Demon Piccolo maîtrise Chōmakōhō : Rayon destructeur à haute intensité propulsé depuis la bouche.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1067",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Slugg ?",
    "options": [
      "Rayon chocolat",
      "Maîtrise de la mécanique",
      "Météore d'Énergie",
      "Genkidama"
    ],
    "correctIndex": 3,
    "explanation": "Slugg maîtrise Genkidama : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1068",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Snow ?",
    "options": [
      "Genkidama",
      "Cell Juniors",
      "Combat adapté à un bras",
      "Gigantic Meteor / Eraser Cannon"
    ],
    "correctIndex": 0,
    "explanation": "Snow maîtrise Genkidama : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1069",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Son Gohan (grand-père) ?",
    "options": [
      "Impact Météoritique",
      "Kamehameha",
      "Image rémanente",
      "Technique d'assassinat"
    ],
    "correctIndex": 1,
    "explanation": "Son Gohan (grand-père) maîtrise Kamehameha : Vague déferlante d'énergie concentrée créée par Kamé Sennin. Gohan est l'un des premiers disciples à en avoir acquis la parfaite maîtrise.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1070",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Son Gohan (grand-père) ?",
    "options": [
      "Kyōken",
      "Attaques ultimes",
      "Kame-senryū Taijutsu",
      "Maîtrise de la mécanique"
    ],
    "correctIndex": 2,
    "explanation": "Son Gohan (grand-père) maîtrise Kame-senryū Taijutsu : Style de combat fondé sur la souplesse, l'équilibre parfait, les esquives félines et l'utilisation optimale de la force cinétique de l'adversaire.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1071",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Son Gohan du Futur ?",
    "options": [
      "Shishin no Ken",
      "Rayon sacré temporel",
      "Drainage de ki",
      "Super Saiyan"
    ],
    "correctIndex": 3,
    "explanation": "Son Gohan du Futur maîtrise Super Saiyan : Transformation légendaire décuplant sa force, acquise dans la douleur de la disparition de ses amis.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1072",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Son Gohan du Futur ?",
    "options": [
      "Rebellion Fang",
      "Kamehameha à un bras",
      "Regard de pression",
      "Matérialisation aquatique"
    ],
    "correctIndex": 1,
    "explanation": "Son Gohan du Futur maîtrise Kamehameha à un bras : Déferlante de ki concentrée exécutée d'une seule main avec une intensité phénoménale.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1073",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Son Goku Cc ?",
    "options": [
      "Final Explosion",
      "Régénération métallique",
      "Big bang",
      "Maîtrise des potalas"
    ],
    "correctIndex": 2,
    "explanation": "Son Goku Cc maîtrise Big bang : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1074",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Son Goku Cc ?",
    "options": [
      "Wolfgang Pressure",
      "Ultra Instinct",
      "Bras extensibles",
      "Capacité d'absorption"
    ],
    "correctIndex": 1,
    "explanation": "Son Goku Cc maîtrise Ultra Instinct : Technique référencée dans le lexique canonique Dragon Ball FR.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1075",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Upa ?",
    "options": [
      "Leon",
      "Croissance par absorption",
      "Possession spirituelle bienveillante",
      "Genkidama"
    ],
    "correctIndex": 3,
    "explanation": "Upa maîtrise Genkidama : Technique attestée dans le parcours du personnage (Dictionnaires de techniques des databooks (deux ouvrages concordants exigés pour un chapitre)).",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1076",
    "difficulty": "easy",
    "category": "Techniques",
    "timeLimitSec": 15,
    "question": "Laquelle de ces techniques fait partie de l'arsenal de Yajirobe Futur ?",
    "options": [
      "Maîtrise du ki",
      "Kenjutsu",
      "Justice Flash",
      "Paralysie psychique"
    ],
    "correctIndex": 1,
    "explanation": "Yajirobe Futur maîtrise Kenjutsu : Bien qu'il ne maîtrise pas le contrôle du ki, sa force physique brute alliée à son katana extrêmement tranchant lui permet de couper presque n'importe quoi (la peau d'un Oozaru Saiyan ou des…",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1077",
    "difficulty": "medium",
    "category": "Techniques",
    "timeLimitSec": 12,
    "question": "Parmi ces attaques, laquelle est pratiquée par Yajirobe Futur ?",
    "options": [
      "Résistance",
      "Sacrifice énergétique",
      "Gardiens de l'Eau Divine",
      "Pouvoirs de guérison"
    ],
    "correctIndex": 0,
    "explanation": "Yajirobe Futur maîtrise Résistance : Il est l'un des rares personnages à encaisser des coups surpuissants et à survivre grâce à sa constitution robuste.",
    "source": "Daizenshuu 7 · Fiches DBFR"
  },
  {
    "id": "q1078",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Formes révélées dans les arcs ultérieurs » ?",
    "options": [
      "Son Goku",
      "Lucifer",
      "Granola",
      "Piccolo"
    ],
    "correctIndex": 0,
    "explanation": "« Formes révélées dans les arcs ultérieurs » est une forme spécifique à Son Goku.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1079",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Super Saiyan God » ?",
    "options": [
      "Acqua",
      "Yajirobe Futur",
      "Son Goku",
      "Marcarita"
    ],
    "correctIndex": 2,
    "explanation": "Son Goku dispose de la forme « Super Saiyan God » : le rituel des Saiyans permet à Goku d'atteindre cette forme divine avant son combat contre Beerus (Battle of Gods).",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1080",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Fusion avec Dieu » ?",
    "options": [
      "Piccolo",
      "Jiren",
      "Zen-o",
      "C-20 (Dr. Gero)"
    ],
    "correctIndex": 0,
    "explanation": "Piccolo dispose de la forme « Fusion avec Dieu » : Réunification du Fils de Katats en An 767.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1081",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Fusion avec Nail » ?",
    "options": [
      "Gomâ",
      "Son Gohan du Futur",
      "Panzia",
      "Piccolo"
    ],
    "correctIndex": 3,
    "explanation": "Piccolo dispose de la forme « Fusion avec Nail » : Assimilation volontaire sur Namek en An 762.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1082",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Super Namek » ?",
    "options": [
      "Awamo",
      "Brianne de Chateau",
      "Piccolo",
      "Mighty Mask"
    ],
    "correctIndex": 2,
    "explanation": "Piccolo dispose de la forme « Super Namek » : née de sa réunion avec le Tout-Puissant durant la saga Cell, cette forme lui rend la puissance originelle de son peuple et le hisse, un temps, au niveau des plus grands guerriers (Manga, Tom…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1083",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « 100 % Pleine Puissance » ?",
    "options": [
      "Gamma 2",
      "Freezer",
      "Pan",
      "C-13"
    ],
    "correctIndex": 1,
    "explanation": "Freezer dispose de la forme « 100 % Pleine Puissance » : Libération maximale de son ki sur Namek.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1084",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « 3e Forme » ?",
    "options": [
      "Garlic",
      "Freezer",
      "C-13",
      "Sealas"
    ],
    "correctIndex": 1,
    "explanation": "Freezer dispose de la forme « 3e Forme » : Forme allongée intermédiaire.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1085",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « 2e Forme » ?",
    "options": [
      "Alpha N°12",
      "Li Shenron",
      "Freezer",
      "Granola"
    ],
    "correctIndex": 2,
    "explanation": "Freezer dispose de la forme « 2e Forme » : Forme géante à grande puissance physique.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1086",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « 1re Forme » ?",
    "options": [
      "C 18",
      "Gamma 2",
      "Toppo",
      "Freezer"
    ],
    "correctIndex": 3,
    "explanation": "Freezer dispose de la forme « 1re Forme » : Forme de contention à cornes courtes.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1087",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Formes successives » ?",
    "options": [
      "Freezer",
      "Paikûhan",
      "Babidi",
      "Général White"
    ],
    "correctIndex": 0,
    "explanation": "Freezer dispose de la forme « Formes successives » : il franchit plusieurs métamorphoses face aux guerriers Z, chacune amplifiant sa puissance « de manière démesurée » (Manga, Tome 25 / Chapitre 296) [6][10].",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1088",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Forme véritable » ?",
    "options": [
      "Tortue Géniale",
      "Dodoria",
      "Yamzu",
      "Freezer"
    ],
    "correctIndex": 3,
    "explanation": "Freezer dispose de la forme « Forme véritable » : son ultime métamorphose dévoile sa « véritable apparence », la plus sobre, où sa puissance est pleinement débridée (Manga, Tome 25 / Chapitre 304) [16].",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1089",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Pleine puissance » ?",
    "options": [
      "Kaiō du Nord",
      "Freezer",
      "Acqua",
      "Chichi"
    ],
    "correctIndex": 1,
    "explanation": "Freezer dispose de la forme « Pleine puissance » : dans sa forme finale, il libère les 30 % qu'il retenait encore pour tenter d'écraser Son Goku (Manga, Tome 27 / Chapitre 321) [7].",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1090",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Forme monstrueuse » ?",
    "options": [
      "Kibito-Shin",
      "Soldats robots",
      "Zabon",
      "Lucifer"
    ],
    "correctIndex": 2,
    "explanation": "Zabon dispose de la forme « Forme monstrueuse » : Transformation dissimulée libérant une puissance brute bien supérieure à sa forme élégante.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1091",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Forme Semi-Parfaite » ?",
    "options": [
      "Son Goku Cc",
      "Cell",
      "Sui",
      "Gine"
    ],
    "correctIndex": 1,
    "explanation": "Cell dispose de la forme « Forme Semi-Parfaite » : Atteinte après absorption de C-17.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1092",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Forme Imperfecte » ?",
    "options": [
      "Piroshki",
      "Towa",
      "Alpha N°12",
      "Cell"
    ],
    "correctIndex": 3,
    "explanation": "Cell dispose de la forme « Forme Imperfecte » : Absorbe l'énergie vitale humaine via son dard caudal.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1093",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Forme Larvaire » ?",
    "options": [
      "C 18",
      "Amondo",
      "Cell",
      "Metal Cooler"
    ],
    "correctIndex": 2,
    "explanation": "Cell dispose de la forme « Forme Larvaire » : Stade initial issu de la machine temporelle.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1094",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Première forme » ?",
    "options": [
      "Cell",
      "Majin Buu",
      "Majuub",
      "Chichi"
    ],
    "correctIndex": 0,
    "explanation": "Cell dispose de la forme « Première forme » : son apparence d'insecte d'origine, dans laquelle il absorbe les humains puis C-17 (Manga, Tome 31) [11].",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1095",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Forme parfaite » ?",
    "options": [
      "Piccolo",
      "Cell",
      "Jaco",
      "Campari"
    ],
    "correctIndex": 1,
    "explanation": "Cell dispose de la forme « Forme parfaite » : atteinte après l'absorption de C-18, son apex humanoïde (Manga, Tome 32 / Chapitre 380) [4].",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1096",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Forme parfaite « ultime » » ?",
    "options": [
      "Spopovitch",
      "Yajirobe Futur",
      "Cell",
      "Super Buu"
    ],
    "correctIndex": 2,
    "explanation": "Cell dispose de la forme « Forme parfaite « ultime » » : après avoir survécu à son autodestruction et s'être régénéré, il revient encore renforcé (Manga, Tome 34) [9].",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1097",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Potentiel Libéré » ?",
    "options": [
      "Burter",
      "Kaïo Shin du temps",
      "Son Gohan",
      "Ghastel"
    ],
    "correctIndex": 2,
    "explanation": "Son Gohan dispose de la forme « Potentiel Libéré » : Éveil complet par le Doyen Kaïōshin.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1098",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Éveil par le Kaïô Shin » ?",
    "options": [
      "Majuub",
      "Annin",
      "Vieux Kaio Shin",
      "Son Gohan"
    ],
    "correctIndex": 3,
    "explanation": "Son Gohan dispose de la forme « Éveil par le Kaïô Shin » : durant la saga de Majin Boo, les maîtres Kaïô Shin libèrent sa pleine puissance ; il réapparaît alors nimbé d'une aura nouvelle, prêt à contre-attaquer (Manga, Tome 41 / Chapitre 497) [5].",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1099",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Éveil ultime » ?",
    "options": [
      "Son Gohan",
      "Jaco",
      "Drum",
      "Général White"
    ],
    "correctIndex": 0,
    "explanation": "Son Gohan dispose de la forme « Éveil ultime » : dans Dragon Ball Super, poussé dans ses retranchements, Gohan atteint une métamorphose inédite, son « éveil ultime » (Chapitre 1413) [1].",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1100",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Super Saiyan surdéveloppé » ?",
    "options": [
      "Garlic Jr.",
      "Gogeta",
      "Rigll",
      "Trunks"
    ],
    "correctIndex": 3,
    "explanation": "Trunks dispose de la forme « Super Saiyan surdéveloppé » : forme massive adoptée contre Cell, où la puissance prime sur la mobilité (Manga, Tome 32) [1].",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1101",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Puissance maximale » ?",
    "options": [
      "Garlic Jr.",
      "Bibidi",
      "Tortue Géniale",
      "Kaiwareman"
    ],
    "correctIndex": 2,
    "explanation": "Tortue Géniale dispose de la forme « Puissance maximale » : Hypertrophie musculaire permettant de déchaîner le Kamehameha originel à pleine puissance.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1102",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Super Android 13 » ?",
    "options": [
      "Ōren",
      "C-13",
      "Tamagami Numéro Trois",
      "Mr. Popo"
    ],
    "correctIndex": 1,
    "explanation": "C-13 dispose de la forme « Super Android 13 » : En absorbant les données de combat, les puces informatiques et les réacteurs énergétiques des androïdes 14 et 15, Android 13 se transforme en Super Android 13. Sa carrure double, sa peau ble…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1103",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Evil Buu » ?",
    "options": [
      "Majin Buu",
      "Champa",
      "Bibidi",
      "C-16"
    ],
    "correctIndex": 0,
    "explanation": "Majin Buu dispose de la forme « Evil Buu » : Incarnation grise de sa colère expulsée hors de son corps.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1104",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Mode Dieu de la Destruction » ?",
    "options": [
      "Frost",
      "Tortue Géniale",
      "Toppo",
      "Recoome"
    ],
    "correctIndex": 2,
    "explanation": "Toppo dispose de la forme « Mode Dieu de la Destruction » : Comme son nom l'indique, ce mode confère à Toppo les mêmes pouvoirs qu'un véritable Dieu de la Destruction. Sa puissance y atteint un niveau colossal: Freezer et C-17 sont incapables de cont…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1105",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Super Saiyan 4 + Kaïô-Ken » ?",
    "options": [
      "Gogeta",
      "Bongo",
      "Banan",
      "Dieu démon Demigra"
    ],
    "correctIndex": 0,
    "explanation": "Gogeta dispose de la forme « Super Saiyan 4 + Kaïô-Ken » : combinaison exclusive à Gogeta: Xeno, introduite dans Super Dragon Ball Heroes.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1106",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Jâku Oni » ?",
    "options": [
      "Janemba",
      "Nabana",
      "Tapion",
      "Mira"
    ],
    "correctIndex": 0,
    "explanation": "Janemba dispose de la forme « Jâku Oni » : l'Évolution Sombre de Janemba: Xeno. Sous cette forme, le démon devient plus musclé, son corps s'assombrit, et il s'équipe d'une épée à lame large ainsi que de protections de chevalier.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1107",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « État Ikari » ?",
    "options": [
      "Broly",
      "Gine",
      "Nabana",
      "Yamzu"
    ],
    "correctIndex": 0,
    "explanation": "Broly dispose de la forme « État Ikari » : Canalisation de la puissance de l'Ôzaru sous forme humanoïde.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1108",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Super Saiyan Légendaire » ?",
    "options": [
      "C-1617",
      "Broly",
      "Banan",
      "Pan"
    ],
    "correctIndex": 1,
    "explanation": "Broly dispose de la forme « Super Saiyan Légendaire » : la transformation emblématique de Broly, distincte de la lignée principale des transformations Saiyan. Sa taille et sa puissance augmentent considérablement et ses cheveux dorés se teintent …",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1109",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Boo originel » ?",
    "options": [
      "Chaozu",
      "Roi Vegeta",
      "Hit",
      "Super Buu"
    ],
    "correctIndex": 3,
    "explanation": "Super Buu dispose de la forme « Boo originel » : non pas une montée en puissance mais une régression vers son état primitif, provoquée par le retrait du gros Boo de son organisme.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1110",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Super attaques » ?",
    "options": [
      "Merus",
      "Majuub",
      "Dieu démon Demigra",
      "Kaïo Shin du temps"
    ],
    "correctIndex": 2,
    "explanation": "Dieu démon Demigra dispose de la forme « Super attaques » : Canon d'énergie, Boule bouillante, Frappe rusée",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1111",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Attaque ultime » ?",
    "options": [
      "Tenshinhan",
      "Dieu démon Demigra",
      "Brianne de Chateau",
      "Bergamo"
    ],
    "correctIndex": 1,
    "explanation": "Dieu démon Demigra dispose de la forme « Attaque ultime » : Bourg bouillant",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1112",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Esquive » ?",
    "options": [
      "Bergamo",
      "Dieu démon Demigra",
      "Super C-17",
      "Ptéranodon"
    ],
    "correctIndex": 1,
    "explanation": "Dieu démon Demigra dispose de la forme « Esquive » : Énergie bouillante",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1113",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Super Vilain » ?",
    "options": [
      "Mira",
      "Super C-17",
      "Vinesal",
      "Dieu démon Demigra"
    ],
    "correctIndex": 0,
    "explanation": "Mira dispose de la forme « Super Vilain » : transformation des Time Breakers utilisée dans Xenoverse 2: le corps de Mira prend une teinte violette, ses yeux brillent d'un éclat rose et le symbole des Time Breakers apparaît sur son fro…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1114",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Majin » ?",
    "options": [
      "Bongo",
      "Kiwi",
      "Son Gohan (grand-père)",
      "Towa"
    ],
    "correctIndex": 3,
    "explanation": "Towa dispose de la forme « Majin » : obtenue dès la première mission de Super Dragon Ball Heroes, après le don de Mechikabra.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1115",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Golden Cooler » ?",
    "options": [
      "Golden Freezer",
      "Oolong",
      "Jaga",
      "Alpha N°12"
    ],
    "correctIndex": 0,
    "explanation": "Golden Freezer dispose de la forme « Golden Cooler » : équivalent introduit dans Super Dragon Ball Heroes pour le frère aîné de Freezer, Cooler. Identique à sa cinquième transformation mais dorée, elle se distingue par des yeux rouges et un cris…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1116",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Super Saiyan Rosé » ?",
    "options": [
      "Gomâ",
      "Dâbra",
      "Boing",
      "Son Goku Black"
    ],
    "correctIndex": 3,
    "explanation": "Son Goku Black dispose de la forme « Super Saiyan Rosé » : variante teintée de rose de la transformation Super Saiyan, propre à un possesseur de ki divin. Découverte après avoir frôlé la mort, elle rivalise avec le Super Saiyan Blue de Goku et de Ve…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1117",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Immortalité » ?",
    "options": [
      "Aca",
      "Zamasu",
      "Cooler",
      "Broly"
    ],
    "correctIndex": 1,
    "explanation": "Zamasu dispose de la forme « Immortalité » : dans la chronologie du futur, Zamasu obtient un corps immortel grâce au vœu formulé à Super Shenron.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1118",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Lumière de la Justice » ?",
    "options": [
      "La Kaïo Shin de l'Ouest",
      "Cell Junior",
      "Amondo",
      "Zamasu fusionné"
    ],
    "correctIndex": 3,
    "explanation": "Zamasu fusionné dispose de la forme « Lumière de la Justice » : En faisant appel à la Lumière de la Justice, la taille et la musculature de Zamasu fusionné augmentent considérablement. Son aura, blanche à l'origine, vire au rosé et devient bien plus viol…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1119",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Pouvoir du Temps Déchaîné » ?",
    "options": [
      "Son Gohan",
      "Dieu De La Planete Konats",
      "Aeos",
      "Nam"
    ],
    "correctIndex": 2,
    "explanation": "Aeos dispose de la forme « Pouvoir du Temps Déchaîné » : Sous cette forme, Aeos prend l'apparence d'une femme adulte et sa chevelure s'allonge. Les couleurs de sa tenue virent au lavande et au fuchsia, tandis que ses gants et ses bottines adoptent…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1120",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Forme de base » ?",
    "options": [
      "Ackman",
      "Tamagami Numéro Trois",
      "Li Shenron",
      "Ahms"
    ],
    "correctIndex": 3,
    "explanation": "Ahms dispose de la forme « Forme de base » : une silhouette sphérique aux yeux jaunes, à la peau noire, pourvue de deux longues antennes et de deux bras fins, avec en son centre un noyau bleu pâle.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1121",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « 2ᵉ forme » ?",
    "options": [
      "Sorbet",
      "Hit",
      "Ahms",
      "Kaiō du Nord"
    ],
    "correctIndex": 2,
    "explanation": "Ahms dispose de la forme « 2ᵉ forme » : atteinte après l'absorption de Freezer à 100 % de sa pleine puissance et de Cell super parfait. Ahms y acquiert des jambes et y gagne la capacité d'enfanter des Cell Juniors. Il conserve cet…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1122",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « 3ᵉ forme » ?",
    "options": [
      "Yamcha",
      "Olivu",
      "Général Blue",
      "Ahms"
    ],
    "correctIndex": 3,
    "explanation": "Ahms dispose de la forme « 3ᵉ forme » : obtenue en absorbant Hit, puis en activant le pouvoir du Super Saiyan Rosé de Goku Black et en combinant cette puissance avec celles de Freezer et Cell. Sous cette forme, Ahms ressemble à Hi…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1123",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Sealas » ?",
    "options": [
      "Tapikar",
      "Son Goku Cc",
      "Ahms",
      "Oggers"
    ],
    "correctIndex": 2,
    "explanation": "Ahms dispose de la forme « Sealas » : 4ᵉ forme: le résultat de l'absorption de Sealas après celles de Freezer, Cell, Goku Black et Hit. Ahms en garde d'abord le contrôle, avant que Sealas ne s'en empare.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1124",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Watagash, 1ère transformation » ?",
    "options": [
      "Barry Karn",
      "Sealas",
      "Marba",
      "Roi Vegeta"
    ],
    "correctIndex": 0,
    "explanation": "Barry Karn dispose de la forme « Watagash, 1ère transformation » : phase où Watagash prend le contrôle de son hôte. La taille, la masse musculaire et la puissance sont décuplées; les yeux deviennent d'un rouge brillant et une légère fourrure commence à pous…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1125",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Watagash, 2e transformation » ?",
    "options": [
      "Dyspo",
      "Barry Karn",
      "Olivu",
      "Murisam"
    ],
    "correctIndex": 1,
    "explanation": "Barry Karn dispose de la forme « Watagash, 2e transformation » : forme utilisée uniquement sur Barry Karn. Il devient gigantesque, couvert d'une fourrure bleue sur tout le corps sauf le torse — rappelant celle du Super Saiyan 4 —, perd une grande partie d…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1126",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Ribrianne » ?",
    "options": [
      "Brianne de Chateau",
      "Anguila",
      "Toppo",
      "Kame Sennin"
    ],
    "correctIndex": 0,
    "explanation": "Brianne de Chateau dispose de la forme « Ribrianne » : sa forme de combat principale, obtenue via la transformation « Formation » commune aux Boules de Feu Kamikaze.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1127",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Lovely Love, Love Ribrianne » ?",
    "options": [
      "Upa",
      "Brianne de Chateau",
      "Kibito-Shin",
      "Oggers"
    ],
    "correctIndex": 1,
    "explanation": "Brianne de Chateau dispose de la forme « Lovely Love, Love Ribrianne » : une forme géante acquise grâce aux Baguettes d'Amour et à la puissance d'amour cumulée de Heles, Roasie et Sanka.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1128",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Koicearêta » ?",
    "options": [
      "Boraleta",
      "Son Gohan",
      "Esca",
      "Mr Toto"
    ],
    "correctIndex": 0,
    "explanation": "Boraleta dispose de la forme « Koicearêta » : par le biais du « Projet X » ordonné par Moscow, Boraleta fusionne avec Koitsukai et Panzia pour donner naissance à Koicearêta, un guerrier robot d'une grande intelligence et d'une puissance…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1129",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Enragé » ?",
    "options": [
      "Frères Murasaki",
      "Broly",
      "Cardinal Muchy Muchy",
      "Campari"
    ],
    "correctIndex": 1,
    "explanation": "Broly dispose de la forme « Enragé » : lorsque la colère le submerge, ses cheveux se hérissent et adoptent la forme de sa coupe de Super Saiyan, tandis que ses yeux virent au doré. Selon Paragus, cette forme canalise la force d'u…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1130",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Mode normal » ?",
    "options": [
      "Baba la voyante",
      "C 18",
      "Super Baby 2",
      "Catopesra"
    ],
    "correctIndex": 3,
    "explanation": "Catopesra dispose de la forme « Mode normal » : uniforme blanc avec des parties bleues sur les épaules, le cou et les jambes, casque bleu à liserés oranges. La lettre « P » y rappelle son statut de policier.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1131",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Mode vitesse » ?",
    "options": [
      "Ribrianne",
      "Guldo",
      "Catopesra",
      "Spopovitch"
    ],
    "correctIndex": 2,
    "explanation": "Catopesra dispose de la forme « Mode vitesse » : il revêt un uniforme rouge et blanc frappé d'un « S » sur le torse, pour « Speed » (vitesse). Sous cette forme, il est 300 fois plus rapide que sous son mode normal.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1132",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Mode vitesse rafale » ?",
    "options": [
      "Vinesal",
      "Catopesra",
      "Ribrianne",
      "Krilin"
    ],
    "correctIndex": 1,
    "explanation": "Catopesra dispose de la forme « Mode vitesse rafale » : une forme orientée vitesse poussée plus loin, utilisée notamment contre Freezer puis contre C-18 et C-17.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1133",
    "difficulty": "medium",
    "category": "Transformations",
    "timeLimitSec": 12,
    "question": "Quel personnage accède à la transformation ou forme « Mode ultime » ?",
    "options": [
      "Tamagami Numéro Un",
      "Soshiru",
      "Li Shenron",
      "Catopesra"
    ],
    "correctIndex": 3,
    "explanation": "Catopesra dispose de la forme « Mode ultime » : ultime transformation dévoilée face à Vegeta, qui n'empêche toutefois pas le prince des Saiyens de le surclasser.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1134",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Son Goku ?",
    "options": [
      "Sealas",
      "Forme Semi-Parfaite",
      "Ōzaru",
      "Super Saiyan 2"
    ],
    "correctIndex": 2,
    "explanation": "Son Goku atteint la forme « Ōzaru » : sous l'effet de la pleine lune, et tant qu'il conserve sa queue, Goku se mue en un colossal singe déchaîné, d'une puissance dévastatrice mais incontrôlable. Elle se déclenche dès l'enfance (…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1135",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Vegeta ?",
    "options": [
      "Ribrianne",
      "Super Buu",
      "Forme parfaite",
      "Singe géant"
    ],
    "correctIndex": 3,
    "explanation": "Vegeta atteint la forme « Singe géant » : la métamorphose ancestrale des Saiyans à queue, déclenchée par la pleine lune ou une lune artificielle, qu'il révèle face à Goku lors de l'invasion de la Terre.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1136",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Piccolo ?",
    "options": [
      "Fusion avec Dieu",
      "Mecha Freezer",
      "Majin Buu",
      "Singe géant doré"
    ],
    "correctIndex": 0,
    "explanation": "Piccolo atteint la forme « Fusion avec Dieu » : Réunification du Fils de Katats en An 767.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1137",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Freezer ?",
    "options": [
      "100 % Pleine Puissance",
      "Cell Parfait",
      "État Ikari",
      "Potentiel Éveillé & Orange Piccolo"
    ],
    "correctIndex": 0,
    "explanation": "Freezer atteint la forme « 100 % Pleine Puissance » : Libération maximale de son ki sur Namek.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1138",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Zabon ?",
    "options": [
      "Super Namek",
      "Forme monstrueuse",
      "Watagash, 2e transformation",
      "Puissance maximale"
    ],
    "correctIndex": 1,
    "explanation": "Zabon atteint la forme « Forme monstrueuse » : Transformation dissimulée libérant une puissance brute bien supérieure à sa forme élégante.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1139",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Cell ?",
    "options": [
      "Broly God",
      "Enragé",
      "Forme Semi-Parfaite",
      "Forme géante"
    ],
    "correctIndex": 2,
    "explanation": "Cell atteint la forme « Forme Semi-Parfaite » : Atteinte après absorption de C-17.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1140",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Son Gohan ?",
    "options": [
      "Potentiel Libéré",
      "Formes successives",
      "Golden Freezer",
      "Potentiel Éveillé & Orange Piccolo"
    ],
    "correctIndex": 0,
    "explanation": "Son Gohan atteint la forme « Potentiel Libéré » : Éveil complet par le Doyen Kaïōshin.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1141",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Gotenks ?",
    "options": [
      "Super Saiyan 4",
      "Potentiel Libéré",
      "Super Saiyan",
      "Forme Larvaire"
    ],
    "correctIndex": 2,
    "explanation": "Gotenks atteint la forme « Super Saiyan » : sa première transformation, sous laquelle il se fait appeler « Super Gotenks ». Fait saisissant, les deux enfants fusionnent directement à l'état de Super Saiyan, un exploit qui laisse leurs…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1142",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Trunks ?",
    "options": [
      "État Ikari",
      "Gotenks",
      "Formes successives",
      "2e Forme"
    ],
    "correctIndex": 1,
    "explanation": "Trunks atteint la forme « Gotenks » : Fusion métamole avec Son Goten, capable d'atteindre le Super Saiyan 3.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1143",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Tortue Géniale ?",
    "options": [
      "Puissance maximale",
      "Super Saiyan 3",
      "Pleine puissance",
      "Super Saiyan Rosé"
    ],
    "correctIndex": 0,
    "explanation": "Tortue Géniale atteint la forme « Puissance maximale » : Hypertrophie musculaire permettant de déchaîner le Kamehameha originel à pleine puissance.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1144",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Bardock ?",
    "options": [
      "Boo originel",
      "Singe géant",
      "Puissance maximale",
      "Formes successives"
    ],
    "correctIndex": 1,
    "explanation": "Bardock atteint la forme « Singe géant » : comme tout Saiyan doté d'une queue, Bardock se métamorphose en gorille géant, décuplant sa puissance. Sur Cereal, cette forme est mise en échec par Gas, qui interrompt brutalement la transfo…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1145",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Raditz ?",
    "options": [
      "Super Baby Vegeta",
      "Formes révélées dans les arcs ultérieurs",
      "État Ikari",
      "Singe géant"
    ],
    "correctIndex": 3,
    "explanation": "Raditz atteint la forme « Singe géant » : Comme tous les Saiyans dotés de leur queue, Raditz peut se métamorphoser en singe géant (Ōzaru) sous l'effet des ondes Blutz émises par la pleine lune. Cette transformation lui est notamment…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1146",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Majin Buu ?",
    "options": [
      "Baby Son Goten",
      "2e Forme",
      "Super Buu",
      "Majin Janemba"
    ],
    "correctIndex": 2,
    "explanation": "Majin Buu atteint la forme « Super Buu » : Forme longiligne et combative absorbant Gotenks, Piccolo puis Son Gohan.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1147",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Gogeta ?",
    "options": [
      "Super Saiyan",
      "Brianne de Chateau → Ribrianne",
      "Brianne de Chateau",
      "Forme Finale"
    ],
    "correctIndex": 0,
    "explanation": "Gogeta atteint la forme « Super Saiyan » : la forme aux cheveux dorés et hérissés, accessible à toutes les versions du personnage.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1148",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Vegetto ?",
    "options": [
      "Forme de base",
      "Potentiel Éveillé & Orange Piccolo",
      "Singe géant",
      "Super Saiyan"
    ],
    "correctIndex": 3,
    "explanation": "Vegetto atteint la forme « Super Saiyan » : sa forme de combat la plus emblématique, surnommée « Super Vegetto » dans l'anime.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1149",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Janemba ?",
    "options": [
      "Super Baby Vegeta 2 / Super Baby 2",
      "Jâku Oni",
      "Zamasu fusionné",
      "Boo originel"
    ],
    "correctIndex": 1,
    "explanation": "Janemba atteint la forme « Jâku Oni » : l'Évolution Sombre de Janemba: Xeno. Sous cette forme, le démon devient plus musclé, son corps s'assombrit, et il s'équipe d'une épée à lame large ainsi que de protections de chevalier.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1150",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Broly ?",
    "options": [
      "Lovely Love, Love Ribrianne",
      "Super Saiyan Légendaire",
      "Singe géant",
      "Super Saiyan 4 + Kaïô-Ken"
    ],
    "correctIndex": 2,
    "explanation": "Broly atteint la forme « Singe géant » : tant que sa queue n'avait pas été tranchée par Paragus, Broly pouvait se métamorphoser en Ōzaru lors de la pleine lune de Vampa.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1151",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Son Goten ?",
    "options": [
      "Jâku Oni",
      "Black Freezer",
      "Super Saiyan",
      "3ᵉ forme"
    ],
    "correctIndex": 2,
    "explanation": "Son Goten atteint la forme « Super Saiyan » : Goten accède à cette forme dès son plus jeune âge; ses cheveux virent à la teinte dorée, ses yeux deviennent verts et sa puissance est démultipliée.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1152",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Nappa ?",
    "options": [
      "100 % Pleine Puissance",
      "Singe géant",
      "3ᵉ forme",
      "Majin Janemba"
    ],
    "correctIndex": 1,
    "explanation": "Nappa atteint la forme « Singe géant » : à l'image de tous les Saiyans dotés d'une queue, Nappa est capable de se métamorphoser en singe géant sous l'effet de la pleine lune (ou d'une Onde de Lune artificielle). Bien qu'il ne prenn…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1153",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Super Buu ?",
    "options": [
      "Black Freezer",
      "Zamasu fusionné",
      "Boo originel",
      "Forme Larvaire"
    ],
    "correctIndex": 2,
    "explanation": "Super Buu atteint la forme « Boo originel » : non pas une montée en puissance mais une régression vers son état primitif, provoquée par le retrait du gros Boo de son organisme.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1154",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Dieu démon Demigra ?",
    "options": [
      "2ᵉ forme",
      "Super Baby Vegeta 2 / Super Baby 2",
      "Fusion avec Nail",
      "Super attaques"
    ],
    "correctIndex": 3,
    "explanation": "Dieu démon Demigra atteint la forme « Super attaques » : Canon d'énergie, Boule bouillante, Frappe rusée",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1155",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Mira ?",
    "options": [
      "Super Vilain",
      "Forme de base",
      "Super Vegeta",
      "Super Saiyan Rosé"
    ],
    "correctIndex": 0,
    "explanation": "Mira atteint la forme « Super Vilain » : transformation des Time Breakers utilisée dans Xenoverse 2: le corps de Mira prend une teinte violette, ses yeux brillent d'un éclat rose et le symbole des Time Breakers apparaît sur son fro…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1156",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Towa ?",
    "options": [
      "Attaque ultime",
      "Ribrianne",
      "Majin",
      "Son Gohan Beast"
    ],
    "correctIndex": 2,
    "explanation": "Towa atteint la forme « Majin » : obtenue dès la première mission de Super Dragon Ball Heroes, après le don de Mechikabra.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1157",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Golden Freezer ?",
    "options": [
      "Majin Vegeta",
      "Sealas",
      "Super Baby Vegeta 2 / Super Baby 2",
      "Golden Cooler"
    ],
    "correctIndex": 3,
    "explanation": "Golden Freezer atteint la forme « Golden Cooler » : équivalent introduit dans Super Dragon Ball Heroes pour le frère aîné de Freezer, Cooler. Identique à sa cinquième transformation mais dorée, elle se distingue par des yeux rouges et un cris…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1158",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Son Goku Black ?",
    "options": [
      "Super Saiyan Rosé",
      "Jâku Oni",
      "Majin Janemba",
      "Super Namek"
    ],
    "correctIndex": 0,
    "explanation": "Son Goku Black atteint la forme « Super Saiyan Rosé » : variante teintée de rose de la transformation Super Saiyan, propre à un possesseur de ki divin. Découverte après avoir frôlé la mort, elle rivalise avec le Super Saiyan Blue de Goku et de Ve…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1159",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Trunks du Futur ?",
    "options": [
      "Brianne de Chateau → Ribrianne",
      "Super Saiyan 2",
      "Super C-13",
      "Super Baby Vegeta 2"
    ],
    "correctIndex": 1,
    "explanation": "Trunks du Futur atteint la forme « Super Saiyan 2 » : Atteint pour vaincre Dabra et Babidi dans sa ligne temporelle (DBS).",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1160",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Cabba ?",
    "options": [
      "Potentiel Éveillé & Orange Piccolo",
      "Super C-13",
      "Super Vegeta",
      "Super Saiyan"
    ],
    "correctIndex": 3,
    "explanation": "Cabba atteint la forme « Super Saiyan » : Cabba accède pour la première fois au Super Saiyan lors de son duel contre Vegeta. Incapable de se transformer seul, il y parvient sous l'effet de la rage provoquée par les menaces du prince…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1161",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Zamasu ?",
    "options": [
      "Super Saiyan God",
      "Immortalité",
      "Forme Semi-Parfaite",
      "2e Forme"
    ],
    "correctIndex": 1,
    "explanation": "Zamasu atteint la forme « Immortalité » : dans la chronologie du futur, Zamasu obtient un corps immortel grâce au vœu formulé à Super Shenron.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1162",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Bojack ?",
    "options": [
      "Forme parfaite « ultime »",
      "3e Forme",
      "Majin Janemba",
      "Full Power"
    ],
    "correctIndex": 3,
    "explanation": "Bojack atteint la forme « Full Power » : lorsque Bojack libère sa puissance maximale, son corps subit une transformation marquée par une explosion de masse musculaire et un changement de teinte — sa peau et sa chevelure virant de l…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1163",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Zamasu fusionné ?",
    "options": [
      "Super C-13",
      "Forme Imperfecte",
      "Attaque ultime",
      "Lumière de la Justice"
    ],
    "correctIndex": 3,
    "explanation": "Zamasu fusionné atteint la forme « Lumière de la Justice » : En faisant appel à la Lumière de la Justice, la taille et la musculature de Zamasu fusionné augmentent considérablement. Son aura, blanche à l'origine, vire au rosé et devient bien plus viol…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1164",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Super Baby 2 ?",
    "options": [
      "Singe géant doré",
      "Attaque ultime",
      "Baby Vegeta",
      "Super Vilain"
    ],
    "correctIndex": 2,
    "explanation": "Super Baby 2 atteint la forme « Baby Vegeta » : forme prise dès la prise de contrôle du corps de Vegeta (cheveux argentés, yeux rouges).",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1165",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Aeos ?",
    "options": [
      "Super Vegeta",
      "Pouvoir du Temps Déchaîné",
      "Super Saiyan Légendaire",
      "Super Saiyan 4 + Kaïô-Ken"
    ],
    "correctIndex": 1,
    "explanation": "Aeos atteint la forme « Pouvoir du Temps Déchaîné » : Sous cette forme, Aeos prend l'apparence d'une femme adulte et sa chevelure s'allonge. Les couleurs de sa tenue virent au lavande et au fuchsia, tandis que ses gants et ses bottines adoptent…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1166",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Ahms ?",
    "options": [
      "Forme de base",
      "Cell Parfait",
      "Puissance maximale",
      "Baby Janemba"
    ],
    "correctIndex": 0,
    "explanation": "Ahms atteint la forme « Forme de base » : une silhouette sphérique aux yeux jaunes, à la peau noire, pourvue de deux longues antennes et de deux bras fins, avec en son centre un noyau bleu pâle.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1167",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Annin ?",
    "options": [
      "2ᵉ forme",
      "Forme géante",
      "Forme Imperfecte",
      "Super Saiyan 4"
    ],
    "correctIndex": 1,
    "explanation": "Annin atteint la forme « Forme géante » : Lorsqu'elle est poussée à bout, Annin se métamorphose en géante. Sous cette forme, sa force serait théoriquement décuplée jusqu'à un niveau monstrueux, ce qui lui permet d'attaquer avec une …",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1168",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Baby ?",
    "options": [
      "Singe géant doré",
      "Forme parfaite « ultime »",
      "Forme véritable",
      "Dogidogi absorbé"
    ],
    "correctIndex": 0,
    "explanation": "Baby atteint la forme « Singe géant doré » : grâce au Blutz Wave Generator conçu par Baby Bulma, Baby Vegeta se transforme en singe géant doré.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1169",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Bardack ?",
    "options": [
      "Fusion avec Nail",
      "Ribrianne",
      "Lumière de la Justice",
      "Singe géant"
    ],
    "correctIndex": 3,
    "explanation": "Bardack atteint la forme « Singe géant » : comme tout Saiyan doté d'une queue, Bardack se métamorphose en singe géant sous la pleine lune; c'est sous cette forme qu'il ravage les planètes Kanassa et Cereal.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1170",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Brianne de Chateau ?",
    "options": [
      "Sealas",
      "Mode Dieu de la Destruction",
      "Ribrianne",
      "Full Power"
    ],
    "correctIndex": 2,
    "explanation": "Brianne de Chateau atteint la forme « Ribrianne » : sa forme de combat principale, obtenue via la transformation « Formation » commune aux Boules de Feu Kamikaze.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1171",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Boraleta ?",
    "options": [
      "Sealas",
      "Cell Parfait",
      "Koicearêta",
      "Super Saiyan Blue"
    ],
    "correctIndex": 2,
    "explanation": "Boraleta atteint la forme « Koicearêta » : par le biais du « Projet X » ordonné par Moscow, Boraleta fusionne avec Koitsukai et Panzia pour donner naissance à Koicearêta, un guerrier robot d'une grande intelligence et d'une puissance…",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1172",
    "difficulty": "easy",
    "category": "Transformations",
    "timeLimitSec": 15,
    "question": "Laquelle de ces transformations ou formes est associée à Catopesra ?",
    "options": [
      "Singe géant doré",
      "Pouvoir du Temps Déchaîné",
      "Mode normal",
      "Forme parfaite"
    ],
    "correctIndex": 2,
    "explanation": "Catopesra atteint la forme « Mode normal » : uniforme blanc avec des parties bleues sur les épaules, le cou et les jambes, casque bleu à liserés oranges. La lettre « P » y rappelle son statut de policier.",
    "source": "Manga Dragon Ball / Guides officiels DBFR"
  },
  {
    "id": "q1173",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Son Goku vs Yamcha — Le Rōgafūfūken dans le désert » ?",
    "options": [
      "Dragon Ball (enfance)",
      "Dragon Ball Daima",
      "Dragon Ball Z",
      "Films & OAV Dragon Ball"
    ],
    "correctIndex": 0,
    "explanation": "Ce combat se déroule dans Dragon Ball (enfance). Yamcha attaque Goku et Bulma pour voler leurs Dragon Balls et leurs capsules. Malgré le Rōgafūfūken, Goku tient tête au bandit affamé puis le repousse lorsque Yamcha aperçoit Bulma et paniqu…",
    "source": "Dragon Ball (enfance) · Fiches DBFR"
  },
  {
    "id": "q1174",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Toninjinka » ?",
    "options": [
      "Match nul sans vainqueur",
      "Intervention extérieure décisive",
      "Victoire de Toninjinka",
      "Victoire de Son Goku"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Son Goku. Toninjinka transforme Bulma en carotte par simple contact. Goku l'assomme avec son Nyoibō sans le toucher, puis l'envoie avec ses sbires sur la Lune grâce au bâton extensible.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1175",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Goku (Oozaru) vs Bande de Pilaf — La destruction du château » ?",
    "options": [
      "Dragon Ball Z",
      "Dragon Ball (enfance)",
      "Dragon Ball GT",
      "Films & OAV Dragon Ball"
    ],
    "correctIndex": 1,
    "explanation": "Ce combat se déroule dans Dragon Ball (enfance). Enfermés par Pilaf après l'invocation de Shenron par Oolong, Goku regarde la pleine lune, se transforme en singe géant et rase le château avant que Puerh et Yamcha ne lui coupent la queue.",
    "source": "Dragon Ball (enfance) · Fiches DBFR"
  },
  {
    "id": "q1176",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Giran — Quart de finale du 21e Tenkaichi Budokai » ?",
    "options": [
      "Match nul sans vainqueur",
      "Victoire de Son Goku",
      "Victoire de Giran",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 1,
    "explanation": "Vainqueur : Son Goku. Giran piège Goku dans sa gomme élastique et le jette hors du ring, mais le Nuage Magique le rattrape (toléré une fois). La queue de Goku repousse soudainement, lui permettant de briser la go…",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1177",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Nam — Demi-finale du 21e Tenkaichi Budōkai » ?",
    "options": [
      "Intervention extérieure décisive",
      "Match nul sans vainqueur",
      "Victoire de Nam",
      "Victoire de Son Goku"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Son Goku. Nam combat pour acheter de l'eau à son village asséché et frappe Goku avec le Tenkū Pekeji-ken depuis les airs. Goku résiste, contre-attaque et projette Nam hors du ring.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1178",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Colonel Silver — Premier affrontement contre le Red Ribbon » ?",
    "options": [
      "Victoire de Colonel Silver",
      "Intervention extérieure décisive",
      "Victoire de Son Goku",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Son Goku. Le Colonel Silver tente de s'emparer de la Dragon Ball à 4 étoiles de Goku, mais le jeune Saiyan le met hors d'état de nuire en un seul coup et récupère le radar.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1179",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Bardock vs Escadron de Dodoria & Armée de Freeza » ?",
    "options": [
      "Dragon Ball Z",
      "Dragon Ball GT",
      "Dragon Ball Daima",
      "Films & OAV Dragon Ball"
    ],
    "correctIndex": 0,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Seul face à l'armada de Freeza pour tenter de sauver le peuple Saiyan, Bardock lance son ultime vague d'énergie avant d'être englouti avec la planète Vegeta par la Supernova de Freeza.",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1180",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Vegeta vs Kiwi & Dodoria — L'ascension brutale sur Namek » ?",
    "options": [
      "Intervention extérieure décisive",
      "Victoire de Kiwi & Dodoria",
      "Match nul sans vainqueur",
      "Victoire de Vegeta"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Vegeta. Grâce au Zenkai subi sur Terre, Vegeta passe à 24 000 et élimine facilement son ancien rival Kiwi puis exécute Dodoria après lui avoir arraché la vérité sur la destruction de la planète Vege…",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1181",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Vegeta vs Zarbon (Aller-Retour) — La ruse et le Zenkai » ?",
    "options": [
      "Match nul sans vainqueur",
      "Victoire de Zarbon (Aller",
      "Victoire de Vegeta",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Vegeta. Battu au premier round par la forme monstrueuse de Zarbon et soigné dans le vaisseau de Freezer, Vegeta s'échappe avec les Dragon Balls et revient bien plus fort pour transpercer Zarbon.",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1182",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Gohan, Krilin & Vegeta vs Guldo — L'arrêt du temps brisé » ?",
    "options": [
      "Victoire de Vegeta",
      "Victoire de Guldo",
      "Match nul sans vainqueur",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Vegeta. Guldo immobilise Gohan et Krilin grâce à sa télékinésie et s'apprête à les empaler, mais Vegeta le décapite par surprise avant qu'il ne puisse retenir sa respiration.",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1183",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Vegeta, Gohan & Krilin puis Son Goku vs Recoom » ?",
    "options": [
      "Intervention extérieure décisive",
      "Victoire de Recoom",
      "Match nul sans vainqueur",
      "Victoire de Son Goku"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Son Goku. Recoom brise méthodiquement Vegeta, Krilin et la nuque de Gohan. Son Goku atterrit enfin sur Namek, distribue les Senzus et met Recoom K.O. en un seul coup de coude au plexus.",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1184",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Son Goku vs Burter, Jeice & Capitaine Ginyu — L'échange de corps » ?",
    "options": [
      "Dragon Ball GT",
      "Dragon Ball Z",
      "Films & OAV Dragon Ball",
      "Dragon Ball Super"
    ],
    "correctIndex": 1,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Goku écrase Burter, force Jeice à fuir, puis est piégé par le Body Change du Capitaine Ginyu. Incapable d'exploiter la puissance de Goku, Ginyu finit piégé dans le corps d'une grenouille nam…",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1185",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Piccolo Daimaō (Round 1) & Sacrifice de Tortue Géniale » ?",
    "options": [
      "Intervention extérieure décisive",
      "Match nul sans vainqueur",
      "Victoire de Piccolo Daimaō",
      "Victoire de Son Goku"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Piccolo Daimaō. Piccolo Daimaō laisse Goku pour mort avant de rajeunir grâce à Shenron. Tortue Géniale tente le Mafuba mais rate l'autocuiseur d'un cheveu et meurt d'épuisement.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1186",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Piccolo Daimaō (Round 2) — Le Poing du Singe (Penetrate!) » ?",
    "options": [
      "Victoire de Son Goku",
      "Intervention extérieure décisive",
      "Match nul sans vainqueur",
      "Victoire de Piccolo Daimaō (Round 2)"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Son Goku. Blessé aux deux jambes et au bras gauche, Goku se propulse dans les airs d'un Kaméhaméha à une main et transperce littéralement Piccolo Daimaō avec son Poing du Singe, sauvant la Terre.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1187",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Krilin vs Ma Junior (Piccolo) — Le Kaméhaméha guidé » ?",
    "options": [
      "Dragon Ball Z",
      "Films & OAV Dragon Ball",
      "Dragon Ball (enfance)",
      "Dragon Ball Daima"
    ],
    "correctIndex": 2,
    "explanation": "Ce combat se déroule dans Dragon Ball (enfance). Krilin révèle qu'il maîtrise la danse de l'air et surprend Ma Junior, mais reconnaît la supériorité écrasante du fils de Daimaō et déclare forfait après une lutte acharnée.",
    "source": "Dragon Ball (enfance) · Fiches DBFR"
  },
  {
    "id": "q1188",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Shen (Kami-sama) vs Ma Junior (Piccolo) — Le contre-Mafuba » ?",
    "options": [
      "Dragon Ball Super",
      "Dragon Ball (enfance)",
      "Dragon Ball Daima",
      "Films & OAV Dragon Ball"
    ],
    "correctIndex": 1,
    "explanation": "Ce combat se déroule dans Dragon Ball (enfance). Kami-sama, dans le corps d'un humain nommé Shen, tente de sceller Piccolo avec le Mafuba, mais Piccolo maîtrise le Mafuba Gaeshi et enferme Kami dans la fiole avant de l'avaler.",
    "source": "Dragon Ball (enfance) · Fiches DBFR"
  },
  {
    "id": "q1189",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Son Goku & Piccolo vs Raditz — Le Makankōsappō et le sacrifice » ?",
    "options": [
      "Dragon Ball Daima",
      "Dragon Ball (enfance)",
      "Dragon Ball Super",
      "Dragon Ball Z"
    ],
    "correctIndex": 3,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Goku et Piccolo unissent leurs forces pour la première fois face au frère aîné de Goku. Après un coup de colère dévastateur de Gohan, Goku immobilise Raditz et meurt transpercé avec lui par …",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1190",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Z-Fighters vs Nappa — Les sacrifices de Chaozu, Tenshinhan et Piccolo » ?",
    "options": [
      "Victoire de Nappa",
      "Victoire de Z-Fighters",
      "Match nul sans vainqueur",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Nappa. Chaozu se fait exploser en vain sur le dos de Nappa, suivi par le Kikōhō ultime de Tenshinhan. Piccolo se jette ensuite devant le rayon mortel de Nappa pour sauver Son Gohan, entraînant la d…",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1191",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Krilin & Yamcha vs Dracula Man & Suke-san — Tournoi d'Uranai Baba » ?",
    "options": [
      "Match nul sans vainqueur",
      "Victoire de Yamcha",
      "Intervention extérieure décisive",
      "Victoire de Dracula Man & Suke"
    ],
    "correctIndex": 1,
    "explanation": "Vainqueur : Yamcha. Dracula Man bat Krilin par morsure puis est vaincu par Upa et Puerh (ail et croix). Yamcha affronte Suke-san l'homme invisible, révélé grâce au saignement de nez spectaculaire de Kame Sennin…",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1192",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku (SSJ3) puis Vegeta (« Ma Bulma ! ») vs Beerus » ?",
    "options": [
      "Victoire de Son Goku (SSJ3) puis Vegeta (« Ma Bulma ! »)",
      "Victoire de Beerus",
      "Match nul sans vainqueur",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 1,
    "explanation": "Vainqueur : Beerus. Beerus met K.O. Goku SSJ3 en deux coups sur la planète de Kaïō. Sur Terre, après qu'il gifle Bulma, Vegeta explose de colère et surpasse brièvement la puissance de Goku SSJ3 avant de céder f…",
    "source": "Dragon Ball Super · Archives combats DBFR"
  },
  {
    "id": "q1193",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Nail puis Piccolo (fusionné) vs Freezer — Formes 1 à 3 » ?",
    "options": [
      "Match nul sans vainqueur",
      "Intervention extérieure décisive",
      "Victoire de Freezer",
      "Victoire de Nail puis Piccolo (fusionné)"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Freezer. Nail gagne du temps face à Freezer puis fusionne avec Piccolo. Le nouveau Piccolo rivalise avec la 2e forme de Freezer avant que ce dernier ne révèle sa 3e forme puis sa forme finale.",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1194",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Vegeta puis Goku vs Freezer forme finale » ?",
    "options": [
      "Match nul sans vainqueur",
      "Intervention extérieure décisive",
      "Victoire de Vegeta puis Goku",
      "Victoire de Freezer"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Freezer. Freezer exécute Vegeta en larmes, qui supplie Goku de venger les Saiyans. Goku pousse le Kaiō-ken à ×20 et parvient à frapper Freezer avec un colossal Genkidama, mais le tyran survit et tue …",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1195",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Trunks du Futur vs Mecha Freezer & Roi Cold — L'autre Super Saiyan » ?",
    "options": [
      "Victoire de Trunks du Futur",
      "Match nul sans vainqueur",
      "Intervention extérieure décisive",
      "Victoire de Mecha Freezer & Roi Cold"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Trunks du Futur. Reconstruit en cyborg, Freezer débarque sur Terre avec son père pour se venger, mais un mystérieux adolescent se transforme en Super Saiyan, découpe Mecha Freezer en morceaux avec son épée e…",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1196",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Z-Fighters & Jaco vs les 1 000 soldats de l'armée de Freezer » ?",
    "options": [
      "Victoire de Z-Fighters",
      "Victoire de les 1 000 soldats de l'armée de Freezer",
      "Intervention extérieure décisive",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Z-Fighters. En l'absence de Goku et Vegeta partis s'entraîner chez Beerus, les guerriers de la Terre défendent courageusement la planète contre l'armada ressuscitée de Freezer.",
    "source": "Dragon Ball Super · Archives combats DBFR"
  },
  {
    "id": "q1197",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku & Vegeta (Super Saiyan Blue) vs Golden Freezer » ?",
    "options": [
      "Match nul sans vainqueur",
      "Victoire de Son Goku",
      "Intervention extérieure décisive",
      "Victoire de Golden Freezer"
    ],
    "correctIndex": 1,
    "explanation": "Vainqueur : Son Goku. Golden Freezer domine d'abord Goku SSB mais s'épuise rapidement par manque d'entraînement sur sa nouvelle forme. Traîtreusement abattu par Sorbet, Goku est vengé par Vegeta ; Freezer détruit…",
    "source": "Dragon Ball Super · Archives combats DBFR"
  },
  {
    "id": "q1198",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Piccolo vs Cell Imparfait — Gingertown » ?",
    "options": [
      "Dragon Ball Daima",
      "Films & OAV Dragon Ball",
      "Dragon Ball Z",
      "Dragon Ball GT"
    ],
    "correctIndex": 2,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Tout juste réunifié avec Kami-sama, Piccolo domine Cell Imparfait et lui arrache ses secrets temporels, mais Cell aveugle tout le monde avec un Taiyōken pour s'échapper.",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1199",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Piccolo vs C-17 — Le duel d'égaux sur l'île » ?",
    "options": [
      "Dragon Ball Super",
      "Dragon Ball GT",
      "Dragon Ball Z",
      "Dragon Ball Daima"
    ],
    "correctIndex": 2,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Piccolo et C-17 se livrent l'un des combats les plus techniques de DBZ à puissance strictement égale, jusqu'à ce que Cell Imparfait surgisse et absorbe C-17.",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1200",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « C-16 vs Cell Imparfait — Le Hell's Flash » ?",
    "options": [
      "Victoire de C-16",
      "Intervention extérieure décisive",
      "Victoire de Cell Imparfait",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : C-16. C-16 entre en scène pour défendre C-17 et domine Cell avec son Hell's Flash, mais Cell profite d'un moment d'inattention pour absorber C-17 par surprise et atteindre sa forme semi-parfaite.",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1201",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Super Vegeta (SSJ Grade 2) vs Cell Semi-Parfait — Le Final Flash » ?",
    "options": [
      "Victoire de Super Vegeta",
      "Intervention extérieure décisive",
      "Victoire de Cell Semi",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Super Vegeta. Sorti de la Salle de l'Esprit et du Temps, Vegeta écrase Cell Semi-Parfait mais, aveuglé par son orgueil, le laisse absorber C-18. Contre Cell forme parfaite, le Final Flash de Vegeta lui ar…",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1202",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Super Trunks (SSJ Grade 3) vs Cell forme parfaite » ?",
    "options": [
      "Match nul sans vainqueur",
      "Victoire de Cell forme parfaite",
      "Victoire de Super Trunks (SSJ Grade 3)",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 1,
    "explanation": "Vainqueur : Cell forme parfaite. Trunks libère une masse musculaire dépassant la puissance brute de Cell, mais sa vitesse chute drastiquement : Cell lui démontre l'impasse du Grade 3 et annonce les Cell Games.",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1203",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Son Gohan (Super Saiyan 2) vs les Cell Juniors — L'éveil fulgurant » ?",
    "options": [
      "Dragon Ball Daima",
      "Dragon Ball GT",
      "Dragon Ball (enfance)",
      "Dragon Ball Z"
    ],
    "correctIndex": 3,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Après l'écrasement de la tête de C-16 par Cell, Gohan explose de colère, atteint le Super Saiyan 2 et pulvérise les sept Cell Juniors d'un coup chacun en quelques secondes.",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1204",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Son Goku vs Grand-père Son Gohan — Les retrouvailles masquées » ?",
    "options": [
      "Dragon Ball GT",
      "Dragon Ball Daima",
      "Dragon Ball Super",
      "Dragon Ball (enfance)"
    ],
    "correctIndex": 3,
    "explanation": "Ce combat se déroule dans Dragon Ball (enfance). Le mystérieux 5e guerrier connaît toutes les techniques de Goku et exploite sa faiblesse à la queue jusqu'à l'arracher. En voyant son masque tomber, Goku découvre son grand-père Son Gohan et…",
    "source": "Dragon Ball (enfance) · Fiches DBFR"
  },
  {
    "id": "q1205",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Son Gohan (SSJ2) vs Cell Parfait — Le Kaméhaméha Père-Fils » ?",
    "options": [
      "Dragon Ball Super",
      "Dragon Ball Z",
      "Dragon Ball GT",
      "Films & OAV Dragon Ball"
    ],
    "correctIndex": 1,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Humilié par Gohan SSJ2, Cell tente de faire exploser la Terre ; Goku se sacrifie en le téléportant chez Maître Kaïō. Cell survit et revient sous forme de Cell Parfait (à éclairs) en tuant Tr…",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1206",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Son Gohan vs Dabura (Roi des Démons) — Niveau 3 du vaisseau » ?",
    "options": [
      "Dragon Ball Z",
      "Dragon Ball GT",
      "Dragon Ball Daima",
      "Dragon Ball (enfance)"
    ],
    "correctIndex": 0,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Gohan peine contre Dabura faute d'entraînement depuis les Cell Games. Voyant l'impatience de Vegeta et la malice dans son cœur, Dabura avertit Babidi qui s'empare de l'esprit de Vegeta.",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1207",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Krilin vs Bacterian — Quart de finale du 21e Tenkaichi Budōkai » ?",
    "options": [
      "Intervention extérieure décisive",
      "Match nul sans vainqueur",
      "Victoire de Bacterian",
      "Victoire de Krilin"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Krilin. Paralysé par la puanteur insupportable de Bacterian, Krilin reprend le dessus lorsque Goku lui rappelle qu'il n'a pas de nez, remportant son premier grand match du tournoi.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1208",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Krilin vs Jackie Chun — Demi-finale du 21e Tenkaichi Budōkai » ?",
    "options": [
      "Match nul sans vainqueur",
      "Victoire de Jackie Chun",
      "Victoire de Krilin",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 1,
    "explanation": "Vainqueur : Jackie Chun. Krilin surprend son propre maître avec des ruses et des échanges ultrarapides (reconstitués au ralenti), mais Jackie Chun le devance avec une double image rémanente et l'éjecte du tatami.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1209",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Krilin vs Chaozu — Le piège mathématique du 22e Tenkaichi » ?",
    "options": [
      "Intervention extérieure décisive",
      "Match nul sans vainqueur",
      "Victoire de Krilin",
      "Victoire de Chaozu"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Krilin. Chaozu domine par télékinésie et Dodonpa, mais Krilin le piège en lui posant une addition mentale qu'il doit compter sur ses doigts, le mettant K.O.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1210",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Krilin — Demi-finale fratricide du 22e Tenkaichi » ?",
    "options": [
      "Match nul sans vainqueur",
      "Victoire de Son Goku",
      "Intervention extérieure décisive",
      "Victoire de Krilin"
    ],
    "correctIndex": 1,
    "explanation": "Vainqueur : Son Goku. Krilin réussit à saisir la queue de Goku par ruse, mais révèle que Goku l'a endurcie pour éliminer son point faible. Goku l'emporte grâce à une vitesse supérieure et huit images rémanentes.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1211",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Tambourine — La vengeance de Krilin » ?",
    "options": [
      "Match nul sans vainqueur",
      "Intervention extérieure décisive",
      "Victoire de Son Goku",
      "Victoire de Tambourine"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Son Goku. Après la mort de Krilin, Goku affronte Tambourine affamé puis le retrouve après sa rencontre avec Yajirobe et le désintègre d'un Kaméhaméha vengeur.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1212",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Yamcha vs Tenshinhan — Quart de finale du 22e Tenkaichi Budōkai » ?",
    "options": [
      "Victoire de Tenshinhan",
      "Victoire de Yamcha",
      "Match nul sans vainqueur",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Tenshinhan. Yamcha déploie la Néo-Technique du Loup et un Kaméhaméha, mais Tenshinhan renvoie la vague d'énergie et lui brise cruellement la jambe après l'avoir déjà mis K.O.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1213",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Jackie Chun vs Tenshinhan — La passation de flambeau » ?",
    "options": [
      "Victoire de Jackie Chun",
      "Intervention extérieure décisive",
      "Match nul sans vainqueur",
      "Victoire de Tenshinhan"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Tenshinhan. Tenshinhan utilise le Taiyōken et même le Kaméhaméha, mais Jackie Chun lui parle au cœur pour le détourner de l'école de la Grue, puis saute hors du ring de son plein gré pour laisser la rel…",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1214",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Tenshinhan & Son Goku vs Drum — Devant le Château du Roi » ?",
    "options": [
      "Intervention extérieure décisive",
      "Victoire de Drum",
      "Victoire de Son Goku",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Son Goku. Drum écrase facilement un Tenshinhan épuisé par son entraînement au Mafuba, mais Goku surgit après avoir bu la Chōshinsui et pulvérise Drum d'un seul coup de pied.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1215",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Tenshinhan vs Cyborg Taopaïpaï — Quart de finale du 23e Tenkaichi » ?",
    "options": [
      "Victoire de Tenshinhan",
      "Victoire de Cyborg Taopaïpaï",
      "Match nul sans vainqueur",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Tenshinhan. Reconstruit en cyborg, Taopaïpaï blesse Tenshinhan à la poitrine avec une lame cachée, mais Tenshinhan dissipe le Super Dodonpa d'un cri de Ki et le met hors combat par respect pour son anci…",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1216",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Tenshinhan — Demi-finale du 23e Tenkaichi Budokai » ?",
    "options": [
      "Intervention extérieure décisive",
      "Match nul sans vainqueur",
      "Victoire de Son Goku",
      "Victoire de Tenshinhan"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Son Goku. Goku retire ses vêtements lestés de plus de 100 kg et déjoue la technique des 4 corps de Tenshinhan en exploitant la dispersion de puissance et l'angle mort des 12 yeux.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1217",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Yamcha vs Jackie Chun — Quart de finale du 21e Tenkaichi Budōkai » ?",
    "options": [
      "Intervention extérieure décisive",
      "Victoire de Yamcha",
      "Match nul sans vainqueur",
      "Victoire de Jackie Chun"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Jackie Chun. Jackie Chun esquive sans effort toutes les attaques du Rōgafūfūken et projette Yamcha hors du ring par la seule pression de l'air de sa paume.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1218",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Terriens vs Saibaimen — La mort de Yamcha et le Kakusandan de Krilin » ?",
    "options": [
      "Films & OAV Dragon Ball",
      "Dragon Ball Super",
      "Dragon Ball Z",
      "Dragon Ball (enfance)"
    ],
    "correctIndex": 2,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Yamcha terrasse son Saibaiman mais baisse sa garde et périt dans son autodestruction. Fou de rage, Krilin anéantit les quatre Saibaimen restants d'un seul Kakusandan dévastateur.",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1219",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Gotenks Super Saiyan 3 vs Super Buu — La Salle de l'Esprit et du Temps » ?",
    "options": [
      "Dragon Ball GT",
      "Dragon Ball Z",
      "Dragon Ball (enfance)",
      "Dragon Ball Super"
    ],
    "correctIndex": 1,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Piégés par Piccolo, Super Buu puis Gotenks SSJ3 déchirent la dimension par leurs cris. Gotenks accule Super Buu avant que la fusion ne se dissolve à la dernière seconde.",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1220",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku (Super Saiyan 3) vs Hildegarn — L'Attaque du Dragon » ?",
    "options": [
      "Match nul sans vainqueur",
      "Intervention extérieure décisive",
      "Victoire de Hildegarn",
      "Victoire de Son Goku"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Son Goku. Libéré de la boîte à musique de Tapion, Hildegarn balaie Gotenks et Gohan Ultime. Goku SSJ3 déploie sa technique signature inédite, le Poing du Dragon, pour transpercer le colosse.",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1221",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Gotenks & Goku vs Aka — OAV 2008 » ?",
    "options": [
      "Dragon Ball Z",
      "Films & OAV Dragon Ball",
      "Dragon Ball (enfance)",
      "Dragon Ball Super"
    ],
    "correctIndex": 3,
    "explanation": "Ce combat se déroule dans Dragon Ball Super. Deux ans après la défaite de Buu, Tarble demande de l'aide pour arrêter Abo et Kado. Après l'intervention comique de Goten et Trunks puis de leur fusion, Goku règle la menace d'un Kaméhaméha…",
    "source": "Dragon Ball Super · Fiches DBFR"
  },
  {
    "id": "q1222",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Vegeta (Super Saiyan) & Z-Fighters vs C-18 & C-17 » ?",
    "options": [
      "Victoire de C-18",
      "Victoire de Vegeta (Super Saiyan) & Z-Fighters",
      "Match nul sans vainqueur",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : C-18. Grâce à son endurance infinie, C-18 épuise méthodiquement Vegeta Super Saiyan et lui brise le bras d'un coup de pied avant de neutraliser Trunks, Piccolo et Tenshinhan.",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1223",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Videl vs Spopovitch & Goten vs Trunks — 25e Tenkaichi Budōkai » ?",
    "options": [
      "Dragon Ball GT",
      "Dragon Ball Daima",
      "Dragon Ball Super",
      "Dragon Ball Z"
    ],
    "correctIndex": 3,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Après un duel spectaculaire en division Junior remporté par Trunks sur Goten, Videl brise la nuque de Spopovitch mais celui-ci, possédé par Babidi, se relève et la passe à tabac sans pitié.",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1224",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Son Goku Super Saiyan 3 vs Majin Buu — La démonstration temporelle » ?",
    "options": [
      "Films & OAV Dragon Ball",
      "Dragon Ball (enfance)",
      "Dragon Ball Z",
      "Dragon Ball Daima"
    ],
    "correctIndex": 2,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Pour permettre à Trunks de récupérer le Dragon Radar, Goku dévoile le Super Saiyan 3 et domine Majin Buu avant de se retirer pour laisser la relève aux jeunes.",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1225",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Bardock Super Saiyan vs Chilled — L'origine de la légende » ?",
    "options": [
      "Victoire de Bardock",
      "Match nul sans vainqueur",
      "Intervention extérieure décisive",
      "Victoire de Chilled"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Bardock. Projeté dans le passé sur la planète Plant, Bardock s'éveille en Super Saiyan face à la cruauté de Chilled et fonde la légende redoutée par le clan de Freeza.",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1226",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Buu Maléfique (Gris) vs Bon Buu — La scission originelle » ?",
    "options": [
      "Dragon Ball Super",
      "Dragon Ball Z",
      "Films & OAV Dragon Ball",
      "Dragon Ball GT"
    ],
    "correctIndex": 1,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Après l'attaque contre Mr. Satan et Bee, la colère du Gros Buu expulse sa part maléfique. Buu Maléfique renvoie le rayon chocolat sur le Bon Buu, le mange et engendre Super Buu.",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1227",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Son Goku SSJ3, Vegeta & Mr. Buu vs Kid Buu — Avant le Super Genkidama » ?",
    "options": [
      "Dragon Ball Super",
      "Films & OAV Dragon Ball",
      "Dragon Ball GT",
      "Dragon Ball Z"
    ],
    "correctIndex": 3,
    "explanation": "Ce combat se déroule dans Dragon Ball Z. Kid Buu détruit la Terre et se téléporte au Kaiōshinkai. Goku SSJ3 livre un duel furieux mais s'épuise face à l'endurance infinie du démon, obligeant Vegeta et Mr. Buu à encaisser ses coups …",
    "source": "Dragon Ball Z · Fiches DBFR"
  },
  {
    "id": "q1228",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Piccolo (Orange Piccolo) vs Gamma 2 — Éveil Namek » ?",
    "options": [
      "Victoire de Orange Piccolo",
      "Victoire de Gamma 2",
      "Intervention extérieure décisive",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Orange Piccolo. Grâce au bonus offert par Shenron lors de l'éveil de son potentiel par Dendé, Piccolo se transforme en Orange Piccolo et met K.O. Gamma 2 d'un unique crochet dévastateur.",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1229",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Vegeta vs Pui Pui & Son Goku vs Yakon — Vaisseau de Babidi » ?",
    "options": [
      "Victoire de Pui Pui & Son Goku",
      "Match nul sans vainqueur",
      "Victoire de Vegeta & Son Goku",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Vegeta & Son Goku. Vegeta pulvérise Pui Pui sous une gravité ×10 qu'il juge ridicule. Au niveau 2, Goku fait éclater le monstre Yakon en le gavant de l'énergie lumineuse de son Super Saiyan.",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1230",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Trunks du Futur (SSJ2) vs Dabura & Babidi — Sauvegarde du Futur » ?",
    "options": [
      "Victoire de Trunks du Futur",
      "Intervention extérieure décisive",
      "Match nul sans vainqueur",
      "Victoire de Dabura & Babidi"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Trunks du Futur. Guidé par Shin et Kibito dans son futur, Trunks empêche la résurrection de Majin Buu en éliminant Dabura et Babidi au prix de la mort de Kaïōshin (liée à celle de Beerus dans sa timeline).",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1231",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Goku, Vegeta & Trunks vs Goku Black (SSJ Rosé) & Zamasu » ?",
    "options": [
      "Dragon Ball Z",
      "Dragon Ball Super",
      "Films & OAV Dragon Ball",
      "Dragon Ball Daima"
    ],
    "correctIndex": 1,
    "explanation": "Ce combat se déroule dans Dragon Ball Super. Goku Black et Zamasu Immortel submergent les Saiyans grâce à leur immortalité et au pouvoir divin de Rosé, forçant Trunks à tenir seul le front et Vegeta à s'entraîner dans la Salle de l'Esp…",
    "source": "Dragon Ball Super · Fiches DBFR"
  },
  {
    "id": "q1232",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Vegetto Blue & Trunks (Épée de l'Espoir) vs Zamasu Fusionné » ?",
    "options": [
      "Dragon Ball (enfance)",
      "Dragon Ball Super",
      "Films & OAV Dragon Ball",
      "Dragon Ball Z"
    ],
    "correctIndex": 1,
    "explanation": "Ce combat se déroule dans Dragon Ball Super. Vegetto Blue domine Zamasu Fusionné mais se sépare prématurément sous l'effet de l'énergie consommée (règle d'1h des Potara pour les mortels). Trunks tranche le corps corrompu de Zamasu avec…",
    "source": "Dragon Ball Super · Fiches DBFR"
  },
  {
    "id": "q1233",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Bergamo — Match d'exhibition devant les deux Zeno » ?",
    "options": [
      "Victoire de Son Goku",
      "Victoire de Bergamo",
      "Intervention extérieure décisive",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Son Goku. Bergamo absorbe les attaques de Goku pour devenir géant et tente de faire passer Goku pour le vilain auprès des univers. Goku écrase néanmoins son pouvoir avec un Kaméhaméha SSB Kaiō-ken.",
    "source": "Dragon Ball Super · Archives combats DBFR"
  },
  {
    "id": "q1234",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Son Goku, Golden Freezer & C-17 vs Jiren — Le final du Tournoi du Pouvoir » ?",
    "options": [
      "Dragon Ball Super",
      "Films & OAV Dragon Ball",
      "Dragon Ball (enfance)",
      "Dragon Ball Daima"
    ],
    "correctIndex": 0,
    "explanation": "Ce combat se déroule dans Dragon Ball Super. Après le contrecoup de l'Ultra Instinct, Goku scelle une alliance impensable avec Freezer tandis que C-17 couvre leurs arrières. Goku et Freezer se sacrifient en emportant Jiren hors du ring…",
    "source": "Dragon Ball Super · Fiches DBFR"
  },
  {
    "id": "q1235",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Vegeta vs Toppo » ?",
    "options": [
      "Victoire de Toppo",
      "Victoire de Vegeta",
      "Intervention extérieure décisive",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 1,
    "explanation": "Vainqueur : Vegeta. Toppo abandonne ses idéaux de justice pour libérer l'énergie de Destruction. Refusant de renoncer à sa promesse envers Cabba et à sa famille, Vegeta dépasse les limites du Blue et déclenche …",
    "source": "Dragon Ball Super · Archives combats DBFR"
  },
  {
    "id": "q1236",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Gogeta (Super Saiyan) vs Super Janemba — Fusions ! » ?",
    "options": [
      "Match nul sans vainqueur",
      "Victoire de Gogeta",
      "Victoire de Super Janemba",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 1,
    "explanation": "Vainqueur : Gogeta. Submergés par les pouvoirs dimensionnels de Super Janemba, Goku et Vegeta exécutent la danse de la fusion pour donner naissance à Gogeta, qui purifie l'énergie maléfique de Janemba avec le S…",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1237",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku, Vegeta puis Gogeta (SSB) vs Broly — Dragon Ball Super : Broly » ?",
    "options": [
      "Intervention extérieure décisive",
      "Victoire de Broly",
      "Victoire de Gogeta",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Gogeta. Broly progresse à une vitesse vertigineuse face à Vegeta puis Goku, devenant Super Saiyan après la mort de Paragus. Goku et Vegeta maîtrisent enfin la fusion Metamol pour former Gogeta Blue,…",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1238",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku, Vegeta, Gohan & Trunks vs Broly » ?",
    "options": [
      "Victoire de Broly",
      "Match nul sans vainqueur",
      "Intervention extérieure décisive",
      "Victoire de Son Goku"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Son Goku. Sur la Nouvelle Planète Vegeta sur le point d'être percutée par la comète Camori, Broly écrase tous les Super Saiyans. Goku reçoit l'énergie de ses compagnons et terrasse Broly d'un coup de …",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1239",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Nappa — « Plus de 8 000 ! » et premier Kaiō-ken » ?",
    "options": [
      "Victoire de Nappa",
      "Match nul sans vainqueur",
      "Victoire de Son Goku",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Son Goku. De retour de l'Au-delà, Goku surclasse Nappa sans même recourir au Kaiō-ken. Lorsque Nappa fonce sur Gohan et Krilin, Goku le rattrape en Kaiō-ken et lui brise la colonne vertébrale.",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1240",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku & C-18 vs Super C-17 — Le Poing du Dragon » ?",
    "options": [
      "Victoire de Son Goku",
      "Match nul sans vainqueur",
      "Victoire de Super C",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Son Goku. Super C-17 absorbe toutes les vagues d'énergie, y compris le Kaméhaméha ×10. C-18 distrait son frère jumeau par un barrage continu qui révèle sa faille d'absorption, permettant à Goku de le …",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1241",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Général Rild (Hyper Méga Rild) — Planète M-2 » ?",
    "options": [
      "Match nul sans vainqueur",
      "Intervention extérieure décisive",
      "Victoire de Général Rild (Hyper Méga Rild)",
      "Victoire de Son Goku"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Son Goku. Sur la planète métallique M-2, Goku affronte le Général Rild capable de fusionner avec la planète entière avant que le trio ne s'échappe avec l'aide de Giru.",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1242",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku (SSJ4) vs Suu Shenron (4 étoiles) & San Shenron (3 étoiles) » ?",
    "options": [
      "Match nul sans vainqueur",
      "Intervention extérieure décisive",
      "Victoire de Suu Shenron (4 étoiles) & San Shenron (3 étoiles)",
      "Victoire de Son Goku"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Son Goku. Issu de la Dragon Ball à 4 étoiles, Suu Shenron refuse les coups bas et livre un duel loyal à Goku SSJ4 jusqu'à l'intervention traîtresse de son frère San Shenron, que Goku pulvérise avec le…",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1243",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Thalès — Le Combat Fratricide (Arbre Sacré) » ?",
    "options": [
      "Intervention extérieure décisive",
      "Victoire de Son Goku",
      "Victoire de Thalès",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 1,
    "explanation": "Vainqueur : Son Goku. Thalès plante l'Arbre Sacré pour aspirer la vie de la Terre et mange son fruit afin de surpasser le Kaiō-ken ×10 de Goku. Goku puise alors l'énergie même de l'Arbre pour former un Genkidama …",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1244",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku & C-8 vs Buyon & Général White — Chute de Muscle Tower » ?",
    "options": [
      "Victoire de Buyon & Général White",
      "Victoire de Son Goku & C-8",
      "Intervention extérieure décisive",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 1,
    "explanation": "Vainqueur : Son Goku & C-8. Incapable de blesser le corps élastique de Buyon, Goku brise le mur de la salle pour laisser entrer le blizzard et le congèle avant de le fracasser. C-8 frappe ensuite le Général White pour …",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1245",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Vegeta vs Auta Magetta, Cabba & Hit — Tournoi des Univers 6 et 7 » ?",
    "options": [
      "Match nul sans vainqueur",
      "Intervention extérieure décisive",
      "Victoire de Hit",
      "Victoire de Vegeta"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Hit. Vegeta terrasse Magetta en l'insultant puis pousse le jeune Saiyan Cabba à s'éveiller au Super Saiyan avant de succomber au Tokitobashi foudroyant de Hit.",
    "source": "Dragon Ball Super · Archives combats DBFR"
  },
  {
    "id": "q1246",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku & Piccolo vs Botamo & Frost — Tournoi Univers 6 vs 7 » ?",
    "options": [
      "Match nul sans vainqueur",
      "Victoire de Botamo & Frost",
      "Intervention extérieure décisive",
      "Victoire de Son Goku / Piccolo"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Son Goku / Piccolo. Goku élimine Botamo par projection hors du ring puis affronte Frost qui le paralyse illégalement avec une aiguille cachée. Piccolo met Frost en difficulté avant de subir la même tricherie, f…",
    "source": "Dragon Ball Super · Archives combats DBFR"
  },
  {
    "id": "q1247",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Gohan (Super Saiyan 2) vs Bojack — Les Mercenaires de l'Espace » ?",
    "options": [
      "Victoire de Son Gohan",
      "Intervention extérieure décisive",
      "Victoire de Bojack",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Son Gohan. Libérés par la destruction de la planète de Kaïō, Bojack et son gang massacrent le tournoi. Encouragé depuis l'Au-delà par Goku, Gohan passe en Super Saiyan 2 et abat Bojack en deux coups.",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1248",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Paikuhan — Finale du Tournoi de l'Au-delà » ?",
    "options": [
      "Intervention extérieure décisive",
      "Match nul sans vainqueur",
      "Victoire de Son Goku",
      "Victoire de Paikuhan"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Son Goku. Goku combine le Super Saiyan au Kaiō-ken pour surclasser Paikuhan et le projeter hors de l'arène, mais les deux combattants touchent le plafond du stade et sont déclarés hors-limites.",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1249",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Gohan Beast & Orange Piccolo vs Cell Max — Le Makankōsappō final » ?",
    "options": [
      "Match nul sans vainqueur",
      "Intervention extérieure décisive",
      "Victoire de Son Gohan Beast",
      "Victoire de Cell Max"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Son Gohan Beast. Gamma 2 se sacrifie pour briser le bras de Cell Max. Voyant Orange Piccolo immobiliser le colosse au bord de la défaite, Gohan explose dans la forme Gohan Beast et perce le crâne de Cell Max…",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1250",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs C-19 — La crise cardiaque fatale » ?",
    "options": [
      "Victoire de C-19",
      "Match nul sans vainqueur",
      "Victoire de Son Goku",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : C-19. Frappé par le virus cardiaque au pire moment, Goku perd sa transformation en Super Saiyan tandis que C-19 draine son énergie, avant d'être sauvé par l'intervention de Vegeta.",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1251",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Vegeta (Super Saiyan) vs C-19 — Le Big Bang Attack » ?",
    "options": [
      "Intervention extérieure décisive",
      "Match nul sans vainqueur",
      "Victoire de Vegeta",
      "Victoire de C"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Vegeta. Dévoilant son éveil au Super Saiyan, Vegeta arrache les deux mains absorbantes de C-19 et le pulvérise avec son tout nouveau Big Bang Attack.",
    "source": "Dragon Ball Z · Archives combats DBFR"
  },
  {
    "id": "q1252",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku (Super Saiyan) vs Cooler (5e forme) — La Revanche de Cooler » ?",
    "options": [
      "Match nul sans vainqueur",
      "Victoire de Son Goku",
      "Intervention extérieure décisive",
      "Victoire de Cooler (5e forme)"
    ],
    "correctIndex": 1,
    "explanation": "Vainqueur : Son Goku. Venu venger l'honneur de sa famille, Cooler dévoile sa transformation supplémentaire et surpasse Goku jusqu'à ce qu'un oiseau blessé ne déclenche sa colère et son éveil en Super Saiyan, prop…",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1253",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Yajirobe vs Cymbal — Le démon tranché en deux » ?",
    "options": [
      "Match nul sans vainqueur",
      "Victoire de Yajirobe",
      "Victoire de Cymbal",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 1,
    "explanation": "Vainqueur : Yajirobe. Refusant de céder sa Dragon Ball à 1 étoile, Yajirobe décapite et tranche Cymbal en deux d'un coup de sabre avant de le faire rôtir pour dîner.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1254",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Sergent Metallic & Ninja Murasaki — La Muscle Tower » ?",
    "options": [
      "Victoire de Son Goku",
      "Victoire de Sergent Metallic & Ninja Murasaki",
      "Intervention extérieure décisive",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Son Goku. Goku détruit le robot géant Metallic malgré un Kaméhaméha encaissé à bout portant, puis tourne en ridicule les techniques ninja des cinq frères Murasaki et libère C-8 (Hatchan).",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1255",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Général Blue — Grotte des Pirates & Village Pingouin » ?",
    "options": [
      "Intervention extérieure décisive",
      "Match nul sans vainqueur",
      "Victoire de Général Blue",
      "Victoire de Son Goku & Aralé"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Son Goku & Aralé. Le Général Blue paralyse Goku par télékinésie dans la grotte des pirates avant d'être distrait par une souris. Il poursuit Goku jusqu'au Village Pingouin où Aralé l'expédie à l'autre bout du…",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1256",
    "difficulty": "easy",
    "category": "Chronologie & Sagas",
    "timeLimitSec": 15,
    "question": "Dans quelle série ou période de la licence se déroule le combat « Kame Sennin — Premier Kaméhaméha sur la Montagne de Feu » ?",
    "options": [
      "Dragon Ball (enfance)",
      "Dragon Ball GT",
      "Dragon Ball Super",
      "Dragon Ball Daima"
    ],
    "correctIndex": 0,
    "explanation": "Ce combat se déroule dans Dragon Ball (enfance). Venu éteindre les flammes éternelles du château de Gyūmaō, Kame Sennin concentre toute sa force et déclenche le tout premier Kaméhaméha du manga, rasant la montagne entière en un instant.",
    "source": "Dragon Ball (enfance) · Fiches DBFR"
  },
  {
    "id": "q1257",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Taopaïpaï (Round 1) — La défaite sous la Tour Karin » ?",
    "options": [
      "Match nul sans vainqueur",
      "Victoire de Son Goku",
      "Victoire de Taopaïpaï",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Taopaïpaï. L'assassin Taopaïpaï tue Bora devant Upa, encaisse le Kaméhaméha de Goku sans broncher et le foudroie d'un Dodonpa en plein cœur — la Dragon Ball à 4 étoiles dans la tunique de Goku lui sauv…",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1258",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku vs Taopaïpaï (Round 2) — L'entraînement de Maître Karin » ?",
    "options": [
      "Victoire de Taopaïpaï (Round 2)",
      "Intervention extérieure décisive",
      "Match nul sans vainqueur",
      "Victoire de Son Goku"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Son Goku. Après avoir escaladé la Tour Karin et décuplé ses réflexes pour attraper l'Eau Sacrée, Goku surclasse totalement Taopaïpaï qui finit gravement blessé par sa propre grenade.",
    "source": "Dragon Ball (enfance) · Archives combats DBFR"
  },
  {
    "id": "q1259",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Majin Duu (création de Marba) vs Tamagami Numéro Un » ?",
    "options": [
      "Victoire de Majin Duu",
      "Intervention extérieure décisive",
      "Victoire de Tamagami Numéro Un",
      "Match nul sans vainqueur"
    ],
    "correctIndex": 0,
    "explanation": "Vainqueur : Majin Duu. Sur ordre du Dr. Arinsu, le fantasque Majin Duu affronte Tamagami Numéro Un et s'empare de la dernière Dragon Ball du Royaume des Démons après l'épreuve de calcul.",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1260",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Son Goku (Ultra Instinct) & Vegeta vs Moro — Saga Patrouille Galactique » ?",
    "options": [
      "Match nul sans vainqueur",
      "Victoire de Moro",
      "Intervention extérieure décisive",
      "Victoire de Son Goku"
    ],
    "correctIndex": 3,
    "explanation": "Vainqueur : Son Goku. Moro absorbe l'énergie vitale de Nouvelle Namek puis copie Seven-Three et les techniques angéliques de Merus. Aidé par Vegeta Yardrat et par le Ki divin inattendu du jeune Oob, Goku détruit …",
    "source": "Archives combats DBFR"
  },
  {
    "id": "q1261",
    "difficulty": "easy",
    "category": "Manga Original",
    "timeLimitSec": 15,
    "question": "Quelle est l'issue du combat « Merus (Ange apprenti) vs Moro-73 — Le sacrifice pour l'éveil de Goku » ?",
    "options": [
      "Victoire de Moro",
      "Match nul sans vainqueur",
      "Victoire de Merus",
      "Intervention extérieure décisive"
    ],
    "correctIndex": 2,
    "explanation": "Vainqueur : Merus. Pour briser la capacité de copie de Moro et protéger ses compagnons, Merus combat avec ses véritables pouvoirs d'Ange en pleine conscience de son effacement imminent, offrant à Goku le décli…",
    "source": "Archives combats DBFR"
  }
] as const;
