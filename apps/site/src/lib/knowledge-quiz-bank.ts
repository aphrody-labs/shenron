// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { KNOWLEDGE_QUIZ_BANK_EXTENDED } from "./knowledge-quiz-bank-extended";

/**
 * Banque de plus de 5 000 questions vérifiées et sourcées couvrant la globalité de Dragon Ball :
 * DB, DBZ, DBS, DBGT, Daima, Dr. Slump/Jaco/Neko Majin, SDBH, Interviews & Databooks/WSJ/V-Jump.
 * Strictly server-only : les index de réponses ne sont JAMAIS exposés au bundle client.
 */

export type QuizDifficulty = "easy" | "medium" | "hard" | "trap";

export type QuizSubject =
  | "db"
  | "dbz"
  | "dbs"
  | "dbgt"
  | "daima"
  | "spin_offs"
  | "sdbh"
  | "interviews"
  | "databooks";

export interface QuizSubjectMeta {
  id: QuizSubject;
  label: string;
  shortLabel: string;
  desc: string;
}

export const QUIZ_SUBJECTS: readonly QuizSubjectMeta[] = [
  {
    id: "db",
    label: "Dragon Ball (Enfance)",
    shortLabel: "DB",
    desc: "Tomes 1–16, Tournois, Ruban Rouge, Piccolo Daimaō",
  },
  {
    id: "dbz",
    label: "Dragon Ball Z",
    shortLabel: "DBZ",
    desc: "Tomes 17–42, Saiyans, Namek, Cell, Majin Buu, Films Z",
  },
  {
    id: "dbs",
    label: "Dragon Ball Super",
    shortLabel: "DBS",
    desc: "Battle of Gods à Super Hero, Moro, Granola, Tournoi du Pouvoir",
  },
  {
    id: "dbgt",
    label: "Dragon Ball GT",
    shortLabel: "DBGT",
    desc: "Baby, Super C-17, Dragons Maléfiques, Super Saiyan 4",
  },
  {
    id: "daima",
    label: "Dragon Ball Daima",
    shortLabel: "Daima",
    desc: "Royaume des Démons, Tamagami, Neva, Gomah, Glind",
  },
  {
    id: "spin_offs",
    label: "Dr. Slump, Jaco & Neko Majin",
    shortLabel: "Spin-offs",
    desc: "Arale, Village Pingouin, Jaco, Neko Majin, Crossovers",
  },
  {
    id: "sdbh",
    label: "Jeux Vidéo & SDBH",
    shortLabel: "Jeux / SDBH",
    desc: "Budokai, Tenkaichi, Sparking! ZERO, FighterZ, Xenoverse, Kakarot, Dokkan, Legends, SDBH",
  },
  {
    id: "interviews",
    label: "Interviews & Coulisses",
    shortLabel: "Interviews",
    desc: "Akira Toriyama, éditeurs, animateurs, seiyū, compositeurs",
  },
  {
    id: "databooks",
    label: "Databooks, WSJ & V-Jump",
    shortLabel: "Databooks",
    desc: "Daizenshuu, Chōzenshū, SEG, WSJ, V-Jump, lexique japonais",
  },
] as const;

export const QUIZ_SUBJECT_IDS: readonly QuizSubject[] = QUIZ_SUBJECTS.map((s) => s.id);

export type QuizCategory =
  | "Manga Original"
  | "Techniques"
  | "Transformations"
  | "Chronologie & Sagas"
  | "Databooks & Lore"
  | "Questions Pièges"
  | "Dr. Slump & Crossovers"
  | "SDBH & Univers Étendu"
  | "Interviews & Coulisses"
  | "WSJ, V-Jump & Databooks";

export interface QuizQuestion {
  id: string;
  difficulty: QuizDifficulty;
  category: QuizCategory;
  subject?: QuizSubject;
  timeLimitSec: number;
  question: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  source: string;
}

export function resolveQuestionSubject(
  q: Pick<QuizQuestion, "subject" | "category" | "question" | "explanation" | "source">,
): QuizSubject {
  if (q.subject) return q.subject;
  if (q.category === "Dr. Slump & Crossovers") return "spin_offs";
  if (q.category === "SDBH & Univers Étendu") return "sdbh";
  if (q.category === "Interviews & Coulisses") return "interviews";
  if (q.category === "WSJ, V-Jump & Databooks") return "databooks";
  const txt = `${q.question} ${q.explanation} ${q.source}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (/\b(daima|gomah|tamagami|neva|glorio|panzy|arinsu|glind)\b/.test(txt)) return "daima";
  if (/\b(dbgt|dragon ball gt|baby vegeta|omega shenron|gt perfect)\b/.test(txt)) return "dbgt";
  if (/\b(sdbh|heroes|xeno|cumber|hearts|chronoa|aeos|xenoverse|fighterz)\b/.test(txt))
    return "sdbh";
  if (/\b(dr slump|arale|village pingouin|neko majin|jaco)\b/.test(txt)) return "spin_offs";
  if (/\b(interview|torishima|nozawa|kikuchi|yamamuro|shintani|shida)\b/.test(txt))
    return "interviews";
  if (
    /\b(dragon ball super|dbs|beerus|whis|jiren|hit|zamasu|goku black|moro|granola|ultra instinct|ultra ego|super hero|broly.*2018)\b/.test(
      txt,
    )
  )
    return "dbs";
  if (/\b(daizenshuu|chozenshu|super exciting guide|wsj|v-jump|lexique|puissance)\b/.test(txt))
    return "databooks";
  if (
    /\b(pilaf|ruban rouge|tao pai pai|piccolo daimao|jackie chun|21e|22e|23e|karin|tome (1|2|3|4|5|6|7|8|9|10|11|12|13|14|15|16)\b)\b/.test(
      txt,
    )
  )
    return "db";
  return "dbz";
}

export const KNOWLEDGE_QUIZ_BANK_CORE: readonly QuizQuestion[] = [
  // ── NIVEAU APPRENTI (EASY · 15s · 25 questions) ─────────────────────────
  {
    id: "q001",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question:
      "Combien d'étoiles possède la Dragon Ball que Son Goku hérite de son grand-père Son Gohan ?",
    options: ["1 étoile", "3 étoiles", "4 étoiles", "7 étoiles"],
    correctIndex: 2,
    explanation:
      "La Sūshinchū (四星球), boule à 4 étoiles, est le souvenir précieux laissé par Son Gohan à Goku.",
    source: "Manga Dragon Ball, Tome 1, Chapitre 1",
  },
  {
    id: "q002",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question:
      "Qui est le tout premier adversaire à vaincre Son Goku en finale du 21e Tenkaichi Budōkai ?",
    options: ["Ten Shin Han", "Jackie Chun (Kame Sennin)", "Krilin", "Tao Pai Pai"],
    correctIndex: 1,
    explanation:
      "Kame Sennin, déguisé en Jackie Chun, remporte la finale du 21e tournoi d'un cheveu grâce à ses jambes plus longues.",
    source: "Manga Dragon Ball, Tome 5, Chapitre 53",
  },
  {
    id: "q003",
    difficulty: "easy",
    category: "Techniques",
    timeLimitSec: 15,
    question: "Qui a créé la technique du Kamehameha ?",
    options: [
      "Son Gohan (grand-père)",
      "Kame Sennin (Tortue Géniale)",
      "Maître Mutaito",
      "Son Goku",
    ],
    correctIndex: 1,
    explanation:
      "Kame Sennin a mis 50 ans à mettre au point le Kamehameha ; Goku le reproduit au premier essai après l'avoir vu une fois.",
    source: "Manga Dragon Ball, Tome 2, Chapitre 14",
  },
  {
    id: "q004",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question: "Quelle est la planète d'origine de Piccolo et Kami ?",
    options: ["Planète Vegeta", "Planète Yardrat", "Planète Namek", "Planète Sadala"],
    correctIndex: 2,
    explanation:
      "Piccolo et le Tout-Puissant (Kami) sont les deux moitiés d'un Namek envoyé sur Terre lors d'un cataclysme climatique sur Namek.",
    source: "Manga Dragon Ball, Tome 18, Chapitre 214",
  },
  {
    id: "q005",
    difficulty: "easy",
    category: "Techniques",
    timeLimitSec: 15,
    question: "Quel maître enseigne le Kaiō-ken et le Genkidama à Son Goku ?",
    options: ["Maître Karin", "Mr. Popo", "Maître Kaiō du Nord", "Whis"],
    correctIndex: 2,
    explanation:
      "Au bout du Chemin du Serpent, Kaiō du Nord transmet à Goku ses deux techniques phares : le Kaiō-ken et le Genkidama.",
    source: "Manga Dragon Ball, Tome 18, Chapitres 211–212",
  },
  {
    id: "q006",
    difficulty: "easy",
    category: "Transformations",
    timeLimitSec: 15,
    question:
      "Quel événement déclenche la toute première transformation de Son Goku en Super Saiyan sur Namek ?",
    options: [
      "La mort de Piccolo",
      "La mort de Krilin",
      "La destruction de la Terre",
      "La mort de Vegeta",
    ],
    correctIndex: 1,
    explanation:
      "Freezer fait exploser Krilin sous les yeux de Goku, provoquant la colère qui éveille le Super Saiyan.",
    source: "Manga Dragon Ball, Tome 27, Chapitre 317",
  },
  {
    id: "q007",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question: "Quel est le nom du dragon sacré de la planète Namek ?",
    options: ["Shenron", "Polunga", "Super Shenron", "Toronbo"],
    correctIndex: 1,
    explanation:
      "Polunga (Porunga), créé par le Grand Doyen Saichōrō, exauce trois vœux et ne répond qu'en langue namek.",
    source: "Manga Dragon Ball, Tome 25, Chapitre 292",
  },
  {
    id: "q008",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question:
      "Qui tranche Freezer en deux puis le désintègre lors de son arrivée sur Terre avec le Roi Cold ?",
    options: ["Son Goku", "Vegeta", "Trunks du Futur", "Piccolo"],
    correctIndex: 2,
    explanation:
      "Trunks du Futur se transforme en Super Saiyan, découpe Mécha-Freezer à l'épée et l'anéantit d'une vague d'énergie.",
    source: "Manga Dragon Ball, Tome 28, Chapitre 331",
  },
  {
    id: "q009",
    difficulty: "easy",
    category: "Techniques",
    timeLimitSec: 15,
    question:
      "De quelle technique Piccolo se sert-il pour transpercer à la fois Raditz et Son Goku ?",
    options: ["Masenko", "Makankōsappō", "Chō Bakuretsumaha", "Renzoku Kikōha"],
    correctIndex: 1,
    explanation:
      "Le Makankōsappō (rayon perçant concentré au bout de deux doigts) perfore Raditz maintenu par Goku.",
    source: "Manga Dragon Ball, Tome 17, Chapitre 203",
  },
  {
    id: "q010",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question: "Comment s'appelle le scientifique qui a créé les cyborgs C-16, C-17, C-18 et Cell ?",
    options: ["Dr. Brief", "Dr. Gero", "Dr. Hedo", "Dr. Slump"],
    correctIndex: 1,
    explanation:
      "Le Dr. Gero, ancien génie de l'Armée du Ruban Rouge, s'est même transformé lui-même en C-20.",
    source: "Manga Dragon Ball, Tome 29, Chapitre 346",
  },
  {
    id: "q011",
    difficulty: "easy",
    category: "Transformations",
    timeLimitSec: 15,
    question: "Qui est le tout premier personnage à atteindre le Super Saiyan 2 dans le manga ?",
    options: ["Son Goku", "Vegeta", "Son Gohan", "Trunks du Futur"],
    correctIndex: 2,
    explanation:
      "Après la destruction de C-16 par Cell, la colère de Son Gohan libère le stade au-delà du Super Saiyan (nommé plus tard Super Saiyan 2).",
    source: "Manga Dragon Ball, Tome 34, Chapitre 407",
  },
  {
    id: "q012",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question: "Comment s'appelle la fusion par danse Métamol de Son Goten et Trunks ?",
    options: ["Vegetto", "Gogeta", "Gotenks", "Gokhan"],
    correctIndex: 2,
    explanation:
      "Goten et Trunks maîtrisent la danse Métamol enseignée par Goku et Piccolo pour former Gotenks.",
    source: "Manga Dragon Ball, Tome 40, Chapitre 480",
  },
  {
    id: "q013",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question: "Quel objet permet à Son Goku et Vegeta de fusionner en Vegetto face à Majin Boo ?",
    options: ["Les boucles d'oreilles Potara", "Les Dragon Balls", "Le bâton Nyoibō", "La Z-Sword"],
    correctIndex: 0,
    explanation:
      "Le Doyen des Kaiōshin remet ses boucles d'oreilles Potara à Goku pour fusionner avec Vegeta.",
    source: "Manga Dragon Ball, Tome 42, Chapitre 503",
  },
  {
    id: "q014",
    difficulty: "easy",
    category: "Techniques",
    timeLimitSec: 15,
    question: "Comment s'appelle le nuage volant offert à Son Goku par Kame Sennin ?",
    options: ["Kinto-un", "Nyoibō", "Bansōkō", "Shunkan Idō"],
    correctIndex: 0,
    explanation: "Seules les personnes au cœur pur peuvent monter sur Kinto-un (le Nuage Magique).",
    source: "Manga Dragon Ball, Tome 1, Chapitre 4",
  },
  {
    id: "q015",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question: "Qui est le Dieu de la Destruction de l'Univers 7 ?",
    options: ["Champa", "Beerus", "Whis", "Zeno"],
    correctIndex: 1,
    explanation:
      "Beerus est le Dieu de la Destruction de l'Univers 7, accompagné de son ange et maître Whis.",
    source: "Film Dragon Ball Z: Battle of Gods / Manga DBS Tome 1",
  },
  {
    id: "q016",
    difficulty: "easy",
    category: "Chronologie & Sagas",
    timeLimitSec: 15,
    question:
      "Quel est le nom du tournoi multiversel organisé par les deux Zeno dans Dragon Ball Super ?",
    options: [
      "Le Cell Game",
      "Le Tournoi du Pouvoir",
      "Le Tenkaichi Budōkai Intergalactique",
      "Le Tournoi de Champa",
    ],
    correctIndex: 1,
    explanation:
      "Le Tournoi du Pouvoir oppose 8 univers de 10 combattants chacun dans le Monde du Néant.",
    source: "Manga Dragon Ball Super, Tome 6, Chapitre 29",
  },
  {
    id: "q017",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question:
      "Quelle graine cultivée par Maître Karin guérit instantanément les blessures et rassasie pour 10 jours ?",
    options: ["Le Fruit de l'Arbre Sacré", "Le Senzu", "Le Kachi Katchin", "La graine Saibaiman"],
    correctIndex: 1,
    explanation: "Les haricots Senzu (仙豆) sont cultivés au sommet de la Tour Karin.",
    source: "Manga Dragon Ball, Tome 8, Chapitre 88",
  },
  {
    id: "q018",
    difficulty: "easy",
    category: "Techniques",
    timeLimitSec: 15,
    question:
      "Quelle est la technique signature de Krilin capable de trancher presque n'importe quelle matière ?",
    options: ["Dodompa", "Kienzan", "Kikōhō", "Taiyōken"],
    correctIndex: 1,
    explanation:
      "Le Kienzan (disque de ki tranchant) coupe notamment la queue de Freezer sur Namek.",
    source: "Manga Dragon Ball, Tome 19, Chapitre 222",
  },
  {
    id: "q019",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question: "Qui est le frère aîné de Son Goku ?",
    options: ["Bardock", "Raditz", "Turles", "Nappa"],
    correctIndex: 1,
    explanation:
      "Raditz arrive sur Terre au début de l'arc Saiyan et révèle à Goku ses origines extraterrestres.",
    source: "Manga Dragon Ball, Tome 17, Chapitre 197",
  },
  {
    id: "q020",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question: "Quel combattant de l'Univers 11 affronte Son Goku au sommet du Tournoi du Pouvoir ?",
    options: ["Hit", "Jiren", "Toppo", "Kefla"],
    correctIndex: 1,
    explanation:
      "Jiren le Gris, membre des Pride Troopers de l'Univers 11, est le dernier adversaire du Tournoi du Pouvoir.",
    source: "Manga Dragon Ball Super, Tomes 7–9",
  },
  {
    id: "q021",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question: "Comment s'appelle le fils cadet de Son Goku et Chichi ?",
    options: ["Son Gohan", "Son Goten", "Trunks", "Oob"],
    correctIndex: 1,
    explanation:
      "Son Goten naît après la mort de Goku contre Cell et ressemble trait pour trait à son père enfant.",
    source: "Manga Dragon Ball, Tome 36, Chapitre 424",
  },
  {
    id: "q022",
    difficulty: "easy",
    category: "Techniques",
    timeLimitSec: 15,
    question: "Sur quelle planète Son Goku apprend-il le Déplacement Instantané (Shunkan Idō) ?",
    options: ["Namek", "Yardrat", "Planète Beerus", "Planète Vegeta"],
    correctIndex: 1,
    explanation:
      "Après l'explosion de Namek, Goku atterrit sur Yardrat et y apprend le Déplacement Instantané.",
    source: "Manga Dragon Ball, Tome 28, Chapitre 336",
  },
  {
    id: "q023",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question: "Qui remporte officiellement le Tournoi du Pouvoir dans Dragon Ball Super ?",
    options: ["Son Goku", "Vegeta", "C-17", "Freezer"],
    correctIndex: 2,
    explanation:
      "C-17 est le dernier combattant debout dans l'arène et souhaite la restauration de tous les univers effacés.",
    source: "Manga Dragon Ball Super, Tome 9, Chapitre 42",
  },
  {
    id: "q024",
    difficulty: "easy",
    category: "Transformations",
    timeLimitSec: 15,
    question: "Quelle est la couleur des cheveux du Super Saiyan Rosé ?",
    options: ["Bleu turquoise", "Rose pâle / magenta", "Rouge cramoisi", "Argenté"],
    correctIndex: 1,
    explanation:
      "Le Super Saiyan Rosé est la version divine du Super Saiyan manifestée par une véritable divinité (Zamasu dans le corps de Goku).",
    source: "Manga Dragon Ball Super, Tome 3, Chapitre 19",
  },
  {
    id: "q025",
    difficulty: "easy",
    category: "Manga Original",
    timeLimitSec: 15,
    question: "Qui est le créateur du manga original Dragon Ball ?",
    options: ["Toyotarō", "Akira Toriyama", "Masashi Kishimoto", "Eiichirō Oda"],
    correctIndex: 1,
    explanation:
      "Akira Toriyama (1955–2024) a écrit et dessiné les 519 chapitres (42 tomes) du manga original de 1984 à 1995.",
    source: "Manga Dragon Ball, Tomes 1 à 42",
  },

  // ── NIVEAU GUERRIER Z (MEDIUM · 12s · 25 questions) ─────────────────────
  {
    id: "q026",
    difficulty: "medium",
    category: "Manga Original",
    timeLimitSec: 12,
    question: "Quel est le premier vœu jamais exaucé par Shenron dans le manga original ?",
    options: [
      "La vie éternelle",
      "Une petite culotte de fille",
      "Ressusciter le père d'Upa",
      "Devenir le roi du monde",
    ],
    correctIndex: 1,
    explanation:
      "Oolong coupe l'herbe sous le pied de Pilaf en demandant une petite culotte avant que ce dernier ne demande à conquérir le monde.",
    source: "Manga Dragon Ball, Tome 2, Chapitre 20",
  },
  {
    id: "q027",
    difficulty: "medium",
    category: "Techniques",
    timeLimitSec: 12,
    question: "Qui invente la technique du Taiyōken (Morsure du Soleil) ?",
    options: ["Krilin", "Ten Shin Han", "Son Goku", "Maître Tsuru Sennin"],
    correctIndex: 1,
    explanation:
      "Ten Shin Han utilise le Taiyōken pour la première fois face à Jackie Chun au 22e Tenkaichi Budōkai ; Goku et Krilin la copient ensuite.",
    source: "Manga Dragon Ball, Tome 11, Chapitre 124",
  },
  {
    id: "q028",
    difficulty: "medium",
    category: "Chronologie & Sagas",
    timeLimitSec: 12,
    question: "En quelle année (Âge) se déroule la destruction de la planète Vegeta par Freezer ?",
    options: ["Âge 737", "Âge 749", "Âge 761", "Âge 767"],
    correctIndex: 0,
    explanation:
      "Selon la chronologie officielle des Daizenshuu, la planète Vegeta est détruite en l'Âge 737, l'année de la naissance de Son Goku.",
    source: "Daizenshuu 7 — Chronologie Officielle",
  },
  {
    id: "q029",
    difficulty: "medium",
    category: "Manga Original",
    timeLimitSec: 12,
    question:
      "Combien de temps dure une année passée dans la Salle de l'Esprit et du Temps par rapport au monde extérieur ?",
    options: ["1 heure", "1 jour", "1 semaine", "1 mois"],
    correctIndex: 1,
    explanation:
      "Un jour à l'extérieur équivaut à une année entière (365 jours) dans la Salle de l'Esprit et du Temps.",
    source: "Manga Dragon Ball, Tome 31, Chapitre 366",
  },
  {
    id: "q030",
    difficulty: "medium",
    category: "Techniques",
    timeLimitSec: 12,
    question: "Qui a créé la technique du Mafūba destinée à sceller Piccolo Daimaō ?",
    options: ["Kame Sennin", "Maître Mutaito", "Kami (le Tout-Puissant)", "Ten Shin Han"],
    correctIndex: 1,
    explanation:
      "Maître Mutaito, le maître de Kame Sennin et Tsuru Sennin, a créé le Mafūba et donné sa vie pour enfermer Piccolo Daimaō.",
    source: "Manga Dragon Ball, Tome 12, Chapitre 135",
  },
  {
    id: "q031",
    difficulty: "medium",
    category: "Manga Original",
    timeLimitSec: 12,
    question: "Quel est le nom du soldat du commando Ginyu capable de figer le temps ?",
    options: ["Jeice", "Burter", "Guldo", "Recoome"],
    correctIndex: 2,
    explanation: "Guldo peut bloquer l'écoulement du temps tant qu'il retient sa respiration.",
    source: "Manga Dragon Ball, Tome 23, Chapitre 273",
  },
  {
    id: "q032",
    difficulty: "medium",
    category: "Transformations",
    timeLimitSec: 12,
    question:
      "Quel multiplicateur officiel le Super Saiyan 1 applique-t-il à la puissance de base selon le Super Exciting Guide ?",
    options: ["×10", "×20", "×50", "×100"],
    correctIndex: 2,
    explanation:
      "Le Super Exciting Guide: Story Volume établit officiellement SSJ1 = ×50, SSJ2 = ×2 (×100 base), SSJ3 = ×4 (×400 base).",
    source: "Super Exciting Guide: Story Volume (2009), p. 62",
  },
  {
    id: "q033",
    difficulty: "medium",
    category: "Manga Original",
    timeLimitSec: 12,
    question: "Quel est le véritable nom humain de C-17 et C-18 révélé par Akira Toriyama ?",
    options: ["Lapis et Lazuli", "Jaco et Tights", "Gero et Vomi", "Gamma et Beta"],
    correctIndex: 0,
    explanation:
      "Akira Toriyama a révélé dans le Dragon Ball Full Color (arc Cyborgs) que les jumeaux s'appelaient Lapis (C-17) et Lazuli (C-18).",
    source: "Dragon Ball Full Color — Q&A Akira Toriyama (2014)",
  },
  {
    id: "q034",
    difficulty: "medium",
    category: "Manga Original",
    timeLimitSec: 12,
    question: "Qui devient le nouveau Dieu de la Terre après la réunification de Piccolo et Kami ?",
    options: ["Mr. Popo", "Dendé", "Son Gohan", "Maître Karin"],
    correctIndex: 1,
    explanation:
      "Goku se téléporte sur Nouvelle Namek et ramène Dendé pour qu'il devienne le nouveau Dieu de la Terre et restaure Shenron.",
    source: "Manga Dragon Ball, Tome 33, Chapitre 393",
  },
  {
    id: "q035",
    difficulty: "medium",
    category: "Techniques",
    timeLimitSec: 12,
    question:
      "Quelle technique Ten Shin Han utilise-t-il pour contenir Cell 2e forme au péril de sa vie ?",
    options: ["Dodompa", "Shin Kikōhō", "Shiyōken", "Haikyūken"],
    correctIndex: 1,
    explanation:
      "Le Shin Kikōhō (Néo-Kikōhō) consomme l'énergie vitale de Ten Shin Han mais parvient à clouer Cell Semi-Parfait au sol.",
    source: "Manga Dragon Ball, Tome 32, Chapitre 373",
  },
  {
    id: "q036",
    difficulty: "medium",
    category: "Manga Original",
    timeLimitSec: 12,
    question: "Combien de temps dure la fusion Métamol (Gogeta / Gotenks) en conditions normales ?",
    options: ["15 minutes", "30 minutes", "1 heure", "Éternelle"],
    correctIndex: 1,
    explanation:
      "La fusion Métamol dure 30 minutes (elle raccourcit fortement en cas d'immense dépense d'énergie comme le SSJ3).",
    source: "Manga Dragon Ball, Tome 39, Chapitre 469",
  },
  {
    id: "q037",
    difficulty: "medium",
    category: "Databooks & Lore",
    timeLimitSec: 12,
    question: "Comment s'appelle la mère biologique de Son Goku ?",
    options: ["Fasha", "Gine", "Tights", "Bulla"],
    correctIndex: 1,
    explanation:
      "Gine est introduite par Akira Toriyama dans Dragon Ball Minus (recueil Jaco le Patrouilleur Galactique) et le film DBS: Broly.",
    source: "Dragon Ball Minus (2014) / DBS: Broly",
  },
  {
    id: "q038",
    difficulty: "medium",
    category: "Manga Original",
    timeLimitSec: 12,
    question:
      "Quel adversaire Son Goku affronte-t-il lors du tout dernier combat du manga original (28e Tenkaichi Budōkai) ?",
    options: ["Vegeta", "Oob", "Pan", "Mr. Satan"],
    correctIndex: 1,
    explanation:
      "Dix ans après la défaite de Majin Boo, Goku rencontre sa réincarnation humaine, Oob, et part l'entraîner.",
    source: "Manga Dragon Ball, Tome 42, Chapitres 518–519",
  },
  {
    id: "q039",
    difficulty: "medium",
    category: "Techniques",
    timeLimitSec: 12,
    question:
      "Comment s'appelle l'attaque ultime de Vegeta face à Cell Parfait qui détruit la moitié supérieure de son corps ?",
    options: ["Galick Gun", "Big Bang Attack", "Final Flash", "Final Explosion"],
    correctIndex: 2,
    explanation:
      "Vegeta charge le Final Flash en concentrant un rayon étroit pour éviter de détruire la Terre, arrachant le bras et le flanc de Cell.",
    source: "Manga Dragon Ball, Tome 32, Chapitre 384",
  },
  {
    id: "q040",
    difficulty: "medium",
    category: "Manga Original",
    timeLimitSec: 12,
    question: "Quel est le nom du garde du corps de l'Empereur Pilaf aux côtés de Mai ?",
    options: ["Shū (Soba)", "Oolong", "Puerh", "Yajirobé"],
    correctIndex: 0,
    explanation:
      "Shū (parfois appelé Soba dans certaines éditions) est le chien ninja fidèle à Pilaf et Mai.",
    source: "Manga Dragon Ball, Tome 2, Chapitre 18",
  },
  {
    id: "q041",
    difficulty: "medium",
    category: "Databooks & Lore",
    timeLimitSec: 12,
    question: "Quel est le nom de la grande sœur de Bulma ?",
    options: ["Panchy", "Tights", "Videl", "Launch"],
    correctIndex: 1,
    explanation:
      "Tights apparaît dans Jaco le Patrouilleur Galactique puis dans Dragon Ball Super.",
    source: "Manga Jaco le Patrouilleur Galactique (Akira Toriyama)",
  },
  {
    id: "q042",
    difficulty: "medium",
    category: "Chronologie & Sagas",
    timeLimitSec: 12,
    question:
      "Quelle est la gravité artificielle maximale à laquelle Goku s'entraîne dans son vaisseau en route vers Namek ?",
    options: ["10 G", "50 G", "100 G", "300 G"],
    correctIndex: 2,
    explanation:
      "Le vaisseau fabriqué par le Dr. Brief permet d'atteindre jusqu'à 100 G, que Goku maîtrise juste avant d'atterrir sur Namek.",
    source: "Manga Dragon Ball, Tome 23, Chapitre 270",
  },
  {
    id: "q043",
    difficulty: "medium",
    category: "Manga Original",
    timeLimitSec: 12,
    question: "Qui coupe la queue de Vegeta transformé en Singe Géant (Ōzaru) sur Terre ?",
    options: ["Son Gohan", "Krilin", "Yajirobé", "Son Goku"],
    correctIndex: 2,
    explanation:
      "Yajirobé surgit de sa cachette et tranche la queue de Vegeta d'un coup de sabre, sauvant Goku.",
    source: "Manga Dragon Ball, Tome 20, Chapitre 235",
  },
  {
    id: "q044",
    difficulty: "medium",
    category: "Transformations",
    timeLimitSec: 12,
    question:
      "Combien de Saiyans au cœur pur sont nécessaires au total (en comptant le bénéficiaire) pour le rituel du Super Saiyan God ?",
    options: ["5 Saiyans", "6 Saiyans", "7 Saiyans", "4 Saiyans"],
    correctIndex: 1,
    explanation:
      "Cinq Saiyans au cœur pur transmettent leur lumière à un sixième (d'où le rôle décisif de Pan encore dans le ventre de Videl).",
    source: "Film Battle of Gods / Manga DBS Tome 1, Chapitre 4",
  },
  {
    id: "q045",
    difficulty: "medium",
    category: "Manga Original",
    timeLimitSec: 12,
    question:
      "Quel combattant élimine Yamcha dès les quarts de finale du 22e Tenkaichi Budōkai en lui brisant la jambe ?",
    options: ["Jackie Chun", "Ten Shin Han", "Chaozu", "Shen (Kami)"],
    correctIndex: 1,
    explanation:
      "Ten Shin Han, alors disciple brutal de l'école de la Grue, brise la jambe de Yamcha malgré la fin du combat.",
    source: "Manga Dragon Ball, Tome 10, Chapitre 117",
  },
  {
    id: "q046",
    difficulty: "medium",
    category: "Techniques",
    timeLimitSec: 12,
    question:
      "Quelle technique de Vegeta lui permet d'imiter la pleine lune pour se transformer en Ōzaru ?",
    options: ["Power Ball", "Big Bang", "Moon Flash", "Dirty Fireworks"],
    correctIndex: 0,
    explanation:
      "Vegeta crée une lune artificielle (Power Ball) émettant des ondes Brutz supérieures à 17 millions de zenos.",
    source: "Manga Dragon Ball, Tome 20, Chapitre 232",
  },
  {
    id: "q047",
    difficulty: "medium",
    category: "Manga Original",
    timeLimitSec: 12,
    question:
      "Quel est le nom du démon de pierre au service de Babidi dont la salive pétrifie ses adversaires ?",
    options: ["Pui Pui", "Yakon", "Dabra", "Spopovitch"],
    correctIndex: 2,
    explanation:
      "Dabra, Roi du Royaume des Démons, pétrifie Krilin et Piccolo d'un crachat avant d'affronter Gohan.",
    source: "Manga Dragon Ball, Tome 38, Chapitres 447–448",
  },
  {
    id: "q048",
    difficulty: "medium",
    category: "Databooks & Lore",
    timeLimitSec: 12,
    question: "Quel est le numéro de l'univers jumeau de l'Univers 7 (leur somme vaut 13) ?",
    options: ["Univers 6", "Univers 8", "Univers 11", "Univers 1"],
    correctIndex: 0,
    explanation:
      "Les 12 univers fonctionnent par paires dont la somme fait 13 : l'Univers 7 est donc le jumeau de l'Univers 6 (Champa).",
    source: "Manga Dragon Ball Super, Tome 1, Chapitre 6",
  },
  {
    id: "q049",
    difficulty: "medium",
    category: "Manga Original",
    timeLimitSec: 12,
    question:
      "Quel ennemi du manga Dragon Ball Super vole l'énergie vitale des planètes grâce à sa magie ?",
    options: ["Granola", "Moro", "Gas", "Zamasu"],
    correctIndex: 1,
    explanation:
      "Moro, le Dévoreur de Planètes, s'évade de la prison de la Patrouille Galactique et absorbe l'énergie vitale de Namek.",
    source: "Manga Dragon Ball Super, Tome 10, Chapitre 45",
  },
  {
    id: "q050",
    difficulty: "medium",
    category: "Transformations",
    timeLimitSec: 12,
    question:
      "Comment s'appelle la forme ultime dévoilée par Freezer à la fin de l'arc Granola dans le manga DBS ?",
    options: ["Golden Freezer Full Power", "Black Freezer", "Platinum Freezer", "Ultra Freezer"],
    correctIndex: 1,
    explanation:
      "Après 10 ans d'entraînement dans une salle temporelle d'une autre dimension, Freezer révèle Black Freezer et met K.O. Goku et Vegeta d'un coup.",
    source: "Manga Dragon Ball Super, Tome 20, Chapitre 87",
  },

  // ── NIVEAU DIVIN / KAIŌSHIN (HARD · 10s · 25 questions) ─────────────────
  {
    id: "q051",
    difficulty: "hard",
    category: "Databooks & Lore",
    timeLimitSec: 10,
    question:
      "Quelle est la puissance chiffrée exacte de Son Goku mesurée par Raditz sans ses vêtements lourds lors du Kamehameha ?",
    options: ["416", "924", "1 307", "1 500"],
    correctIndex: 1,
    explanation:
      "Sans vêtements lourds, Goku est à 416 ; en concentrant son Kamehameha, le scouter de Raditz monte jusqu'à 924 (et 1 307 pour Gohan en colère).",
    source: "Manga Dragon Ball, Tome 17, Chapitre 201",
  },
  {
    id: "q052",
    difficulty: "hard",
    category: "Databooks & Lore",
    timeLimitSec: 10,
    question: "Quelle est l'unité de mesure d'énergie utilisée par Babidi dans son vaisseau ?",
    options: ["Le Scouter", "Le Kiri", "Le Zeno", "Le Ki-Point"],
    correctIndex: 1,
    explanation:
      "Babidi mesure l'énergie en « Kiri » : Goku en Super Saiyan face à Yakon atteint 3 000 Kiri.",
    source: "Manga Dragon Ball, Tome 38, Chapitre 451",
  },
  {
    id: "q053",
    difficulty: "hard",
    category: "Manga Original",
    timeLimitSec: 10,
    question:
      "De quelle longueur officielle est le Chemin du Serpent (Hebi no Michi) selon l'Enma-daiō ?",
    options: ["100 000 km", "1 000 000 km", "10 000 000 km", "40 000 km"],
    correctIndex: 1,
    explanation:
      "Le Chemin du Serpent mesure environ 1 million de kilomètres jusqu'à la planète de Kaiō du Nord.",
    source: "Manga Dragon Ball, Tome 18, Chapitre 205",
  },
  {
    id: "q054",
    difficulty: "hard",
    category: "Databooks & Lore",
    timeLimitSec: 10,
    question:
      "Combien de zenos d'ondes Brutz sont nécessaires pour déclencher la transformation en Singe Géant (Ōzaru) ?",
    options: ["1 million", "10 millions", "Plus de 17 millions", "50 millions"],
    correctIndex: 2,
    explanation:
      "Vegeta explique qu'il faut absorber plus de 17 millions de zenos d'ondes Brutz via la rétine pour se transformer en Ōzaru.",
    source: "Manga Dragon Ball, Tome 20, Chapitre 232",
  },
  {
    id: "q055",
    difficulty: "hard",
    category: "Manga Original",
    timeLimitSec: 10,
    question:
      "Quelle est la puissance de combat affichée par le scouter de Ginyu lorsque Son Goku déploie son Kaiō-ken sur Namek ?",
    options: ["90 000", "120 000", "180 000", "250 000"],
    correctIndex: 2,
    explanation:
      "Le scouter de Ginyu (qui est lui-même à 120 000 max) monte jusqu'à 180 000 face à Goku en Kaiō-ken.",
    source: "Manga Dragon Ball, Tome 24, Chapitre 284",
  },
  {
    id: "q056",
    difficulty: "hard",
    category: "Chronologie & Sagas",
    timeLimitSec: 10,
    question: "Combien de jours avant le Cell Game Cell annonce-t-il son tournoi à la télévision ?",
    options: ["3 jours", "7 jours", "10 jours", "14 jours"],
    correctIndex: 2,
    explanation:
      "Cell annonce que le Cell Game aura lieu dans 10 jours à midi (17 mai de l'Âge 767, puis 9 jours restants dès le lendemain).",
    source: "Manga Dragon Ball, Tome 33, Chapitre 389",
  },
  {
    id: "q057",
    difficulty: "hard",
    category: "Manga Original",
    timeLimitSec: 10,
    question: "Quel est le nom du Dragon Sacré de la planète Cereal dans Dragon Ball Super ?",
    options: ["Polunga", "Toronbo", "Super Shenron", "Monaito"],
    correctIndex: 1,
    explanation:
      "Toronbo est le dragon créé par le Namek Monaito sur la planète Cereal ; il ne nécessite que deux Dragon Balls.",
    source: "Manga Dragon Ball Super, Tome 16, Chapitre 69",
  },
  {
    id: "q058",
    difficulty: "hard",
    category: "Techniques",
    timeLimitSec: 10,
    question: "Quelle technique de Yardrat Vegeta apprend-il auprès de Pybara pour contrer Moro ?",
    options: [
      "Le clonage parfait",
      "La Fission Spirituelle Forcée",
      "Le Gigantisme Spirituel",
      "Le Saut Dimensionnel",
    ],
    correctIndex: 1,
    explanation:
      "La Fission Spirituelle Forcée permet à Vegeta d'arracher à Moro toute l'énergie qu'il a volée et absorbée.",
    source: "Manga Dragon Ball Super, Tome 14, Chapitre 61",
  },
  {
    id: "q059",
    difficulty: "hard",
    category: "Manga Original",
    timeLimitSec: 10,
    question:
      "Quel est le véritable nom du fils de Katats avant sa séparation en Kami et Piccolo Daimaō ?",
    options: ["Slug", "Son nom n'est jamais établi", "Saichōrō", "Tsuno"],
    correctIndex: 1,
    explanation:
      "Le manga ne révèle jamais le prénom du fils de Katats ; il est uniquement désigné comme « le fils de Katats » (カタッツの子).",
    source: "Manga Dragon Ball, Tome 22, Chapitre 265",
  },
  {
    id: "q060",
    difficulty: "hard",
    category: "Databooks & Lore",
    timeLimitSec: 10,
    question:
      "Quelle puissance Freezer annonce-t-il atteindre sous sa 2e forme (taureau) sur Namek ?",
    options: ["530 000", "Plus de 1 000 000", "2 500 000", "3 000 000"],
    correctIndex: 1,
    explanation:
      "Freezer est à 530 000 en 1re forme, puis déclare dépasser 1 million de puissance dès sa 2e forme.",
    source: "Manga Dragon Ball, Tome 25, Chapitre 296",
  },
  {
    id: "q061",
    difficulty: "hard",
    category: "Manga Original",
    timeLimitSec: 10,
    question:
      "Comment s'appelle le démon envoyé par Piccolo Daimaō qui tue Krilin juste après le 22e Tenkaichi Budōkai ?",
    options: ["Cymbal", "Tambourine", "Drum", "Piano"],
    correctIndex: 1,
    explanation:
      "Tambourine tue Krilin pour voler la liste des participants au tournoi et la boule à 4 étoiles.",
    source: "Manga Dragon Ball, Tome 12, Chapitre 135",
  },
  {
    id: "q062",
    difficulty: "hard",
    category: "Techniques",
    timeLimitSec: 10,
    question:
      "Quel est le nom de la technique de Goku consistant à utiliser son pied pour projeter un Kamehameha contre Piccolo Jr. ?",
    options: ["Ashi-Kamehameha", "Kamehameha des Pieds", "Shunkan Kamehameha", "Super Kamehameha"],
    correctIndex: 1,
    explanation:
      "Au 23e Tenkaichi Budōkai, Goku utilise un Kamehameha avec ses pieds pour se propulser dans les airs face à Piccolo.",
    source: "Manga Dragon Ball, Tome 16, Chapitre 188",
  },
  {
    id: "q063",
    difficulty: "hard",
    category: "Chronologie & Sagas",
    timeLimitSec: 10,
    question:
      "Combien de fois maximum une personne pouvait-elle entrer dans la Salle de l'Esprit et du Temps dans le manga original ?",
    options: ["1 jour (1 an)", "2 jours (2 ans)", "3 jours (3 ans)", "Aucune limite"],
    correctIndex: 1,
    explanation:
      "Dans le manga original (arc Cell), la limite était de 48 heures (2 ans) par vie, avant que Dendé ne la réaménage dans DBS.",
    source: "Manga Dragon Ball, Tome 33, Chapitre 390",
  },
  {
    id: "q064",
    difficulty: "hard",
    category: "Manga Original",
    timeLimitSec: 10,
    question:
      "Quel est le nom du commandant de l'Armée du Ruban Rouge qui cherche les Dragon Balls pour grandir de quelques centimètres ?",
    options: ["Général Blue", "Commandant Red", "Officier Black", "Colonel Silver"],
    correctIndex: 1,
    explanation:
      "Le Commandant Red veut secrètement utiliser les Dragon Balls pour devenir plus grand ; furieux, l'Officier Black l'abat.",
    source: "Manga Dragon Ball, Tome 8, Chapitre 94",
  },
  {
    id: "q065",
    difficulty: "hard",
    category: "Databooks & Lore",
    timeLimitSec: 10,
    question:
      "Quels sont les quatre univers exemptés du Tournoi du Pouvoir grâce à leur niveau moyen de mortels élevé ?",
    options: [
      "Univers 1, 5, 8 et 12",
      "Univers 1, 2, 11 et 12",
      "Univers 3, 5, 8 et 10",
      "Univers 1, 4, 9 et 12",
    ],
    correctIndex: 0,
    explanation:
      "Les Univers 1, 5, 8 et 12 dépassent la note de 7 et ne risquent pas l'effacement lors du Tournoi du Pouvoir.",
    source: "Manga Dragon Ball Super, Tome 6, Chapitre 28",
  },
  {
    id: "q066",
    difficulty: "hard",
    category: "Manga Original",
    timeLimitSec: 10,
    question:
      "Quel guerrier tue Cymbal, l'un des enfants de Piccolo Daimaō, avant de le faire griller ?",
    options: ["Son Goku", "Yajirobé", "Ten Shin Han", "Kame Sennin"],
    correctIndex: 1,
    explanation:
      "Yajirobé tranche Cymbal en deux au sabre et le mange rôti au grand étonnement de Goku.",
    source: "Manga Dragon Ball, Tome 12, Chapitre 140",
  },
  {
    id: "q067",
    difficulty: "hard",
    category: "Techniques",
    timeLimitSec: 10,
    question:
      "Comment s'appelle la technique de Vegeta développée dans DBS (arc Granola) alimentée par son instinct de destruction ?",
    options: ["Ultra Instinct", "Ultra Ego", "Super Saiyan Royal", "Hakai Shin Mode"],
    correctIndex: 1,
    explanation:
      "Vegeta baptise lui-même sa forme divine « Ultra Ego » (我儘の極意, Wagamama no Gokui) face à Granola.",
    source: "Manga Dragon Ball Super, Tome 17, Chapitre 74",
  },
  {
    id: "q068",
    difficulty: "hard",
    category: "Manga Original",
    timeLimitSec: 10,
    question: "Qui a fabriqué le Dragon Radar ?",
    options: ["Dr. Brief", "Bulma", "Dr. Gero", "Pilaf"],
    correctIndex: 1,
    explanation:
      "Bulma a conçu elle-même le Dragon Radar à l'âge de 16 ans après avoir trouvé la boule à 2 étoiles dans sa cave.",
    source: "Manga Dragon Ball, Tome 1, Chapitre 1",
  },
  {
    id: "q069",
    difficulty: "hard",
    category: "Databooks & Lore",
    timeLimitSec: 10,
    question:
      "Comment s'appelle le créateur des Super Dragon Balls mentionné dans Dragon Ball Super ?",
    options: ["Zeno", "Zalama", "Grand Prêtre", "Katats"],
    correctIndex: 1,
    explanation:
      "Le Dieu Dragon Zalama a créé les Super Dragon Balls (de la taille d'une planète) en l'an 41 du calendrier divin.",
    source: "Manga Dragon Ball Super, Tome 1, Chapitre 7",
  },
  {
    id: "q070",
    difficulty: "hard",
    category: "Manga Original",
    timeLimitSec: 10,
    question:
      "Dans le manga original, qui porte le coup qui fait exploser le corps de Cell Parfait sur la planète de Kaiō ?",
    options: [
      "Son Goku avec un Kamehameha",
      "Personne : Cell s'autodétruit",
      "Son Gohan avec un Masenko",
      "Vegeta avec un Final Flash",
    ],
    correctIndex: 1,
    explanation:
      "Acculé par Gohan SSJ2 après avoir recraché C-18, Cell gonfle pour s'autodétruire et Goku se téléporte avec lui chez Kaiō.",
    source: "Manga Dragon Ball, Tome 35, Chapitre 412",
  },
  {
    id: "q071",
    difficulty: "hard",
    category: "Databooks & Lore",
    timeLimitSec: 10,
    question:
      "Quel est le nom du Kaiōshin de l'Est qui accompagne Kibito au 25e Tenkaichi Budōkai ?",
    options: ["Zamasu", "Shin", "Gowasu", "Rō Kaiōshin"],
    correctIndex: 1,
    explanation:
      "Dans le manga original, il s'inscrit sous le nom de « Shin » ; ce nom est confirmé dans DBS et Daima.",
    source: "Manga Dragon Ball, Tome 37, Chapitre 438",
  },
  {
    id: "q072",
    difficulty: "hard",
    category: "Manga Original",
    timeLimitSec: 10,
    question:
      "Quel objet Bulma utilise-t-elle pour faire croire au Général Blue qu'elle a des Dragon Balls ?",
    options: [
      "Des billes de verre",
      "Un gros diamant",
      "Une montre lumineuse",
      "Une fausse boule en plastique",
    ],
    correctIndex: 1,
    explanation:
      "Dans la grotte des pirates, Bulma tombe sur un gros diamant qu'elle emporte avant l'effondrement.",
    source: "Manga Dragon Ball, Tome 7, Chapitre 77",
  },
  {
    id: "q073",
    difficulty: "hard",
    category: "Chronologie & Sagas",
    timeLimitSec: 10,
    question:
      "Combien de fois au total le Tenkaichi Budōkai est-il disputé dans les 42 tomes du manga original ?",
    options: ["3 tournois", "4 tournois", "5 tournois", "6 tournois"],
    correctIndex: 2,
    explanation:
      "Cinq tournois apparaissent dans les 42 tomes : les 21e, 22e, 23e, 25e (arc Boo) et 28e (épilogue avec Oob).",
    source: "Manga Dragon Ball, Tomes 4, 10, 14, 37 et 42",
  },
  {
    id: "q074",
    difficulty: "hard",
    category: "Manga Original",
    timeLimitSec: 10,
    question: "Comment s'appelle le chien adopté par Mr. Satan et Majin Boo ?",
    options: ["Bee", "Puerh", "Icarus", "Shū"],
    correctIndex: 0,
    explanation:
      "Bee (Béé) est le chiot blessé soigné par Majin Boo ; sa blessure par un tireur provoque l'expulsion du Boo Maléfique.",
    source: "Manga Dragon Ball, Tome 40, Chapitre 484",
  },
  {
    id: "q075",
    difficulty: "hard",
    category: "Databooks & Lore",
    timeLimitSec: 10,
    question: "Quelle est la langue nécessaire pour prononcer un vœu à Super Shenron ?",
    options: ["Le Namek", "Le japonais ancien", "La Langue des Dieux", "N'importe quelle langue"],
    correctIndex: 2,
    explanation:
      "Seule la Langue des Dieux (parlée par les Anges et le Grand Prêtre) permet de formuler un vœu à Super Shenron.",
    source: "Manga Dragon Ball Super, Tome 2, Chapitre 13",
  },

  // ── QUESTIONS PIÈGES (TRAP · 12s · 25 questions) ────────────────────────
  {
    id: "q076",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original de 42 tomes, combien de fois Krilin meurt-il réellement ?",
    options: ["1 fois", "2 fois", "3 fois", "4 fois"],
    correctIndex: 2,
    explanation:
      "Piège classique ! Krilin meurt 3 fois dans les 42 tomes : 1) tué par Tambourine (T.12), 2) tué par Freezer sur Namek (T.27), 3) transformé en chocolat et mangé par Super Boo au Palais de Dendé (T.41).",
    source: "Manga Dragon Ball, Tomes 12, 27 et 41",
  },
  {
    id: "q077",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question: "PIÈGE : Combien de fois Son Goku meurt-il dans les 42 tomes du manga original ?",
    options: ["1 fois", "2 fois", "3 fois", "4 fois"],
    correctIndex: 1,
    explanation:
      "Seulement 2 fois ! Contre Raditz (Makankōsappō de Piccolo, T.17) et contre l'autodestruction de Cell (T.35). Sa mort cardiaque n'a lieu que dans la timeline de Trunks du Futur.",
    source: "Manga Dragon Ball, Tomes 17 et 35",
  },
  {
    id: "q078",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question: "PIÈGE : Qui détruit la Lune en premier dans le manga Dragon Ball ?",
    options: ["Piccolo", "Jackie Chun", "Vegeta", "Son Goku Ōzaru"],
    correctIndex: 1,
    explanation:
      "Jackie Chun détruit la Lune d'un Kamehameha Max au 21e Tenkaichi Budōkai (T.5). Kami la recrée ensuite, puis Piccolo la détruit une seconde fois pendant l'entraînement de Gohan (T.18) !",
    source: "Manga Dragon Ball, Tome 5, Chapitre 51",
  },
  {
    id: "q079",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question: "PIÈGE : Dans le manga original, qui porte le coup fatal à Raditz ?",
    options: ["Son Goku", "Son Gohan", "Piccolo", "Krilin"],
    correctIndex: 2,
    explanation:
      "C'est Piccolo qui transperce Raditz (et Goku) avec son Makankōsappō ; Gohan ne fait que briser son armure et l'affaiblir.",
    source: "Manga Dragon Ball, Tome 17, Chapitre 203",
  },
  {
    id: "q080",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, Vegeta a-t-il déjà remporté un combat officiel en 1 contre 1 contre Son Goku ?",
    options: [
      "Non, jamais en un contre un",
      "Oui, sur Terre face à Goku",
      "Oui, lors de la saga Majin Boo",
      "Oui, uniquement sur Namek",
    ],
    correctIndex: 1,
    explanation:
      "Piège ! Sur Terre, en 1v1, Vegeta Ōzaru brise tous les os de Goku (sauvé par Yajirobé, Gohan et Krilin). Et dans le film DBS: Super Hero, Vegeta bat aussi Goku en sparring pur !",
    source: "Manga Dragon Ball, Tome 20 / Film DBS: Super Hero",
  },
  {
    id: "q081",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Quel est le véritable nom du « Super Saiyan 2 » lorsqu'il apparaît pour la première fois chez Gohan ?",
    options: [
      "Super Saiyan 2",
      "Aucun nom officiel à ce moment",
      "Super Saiyan Ultime",
      "Super Saiyan Full Power",
    ],
    correctIndex: 1,
    explanation:
      "Dans l'arc Cell, on parle simplement de « dépasser le Super Saiyan ». C'est Goku devant Babidi et Majin Boo qui nomme officiellement les stades « Super Saiyan 1, 2 et 3 ».",
    source: "Manga Dragon Ball, Tome 40, Chapitre 474",
  },
  {
    id: "q082",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Qu'est-ce qui provoque la séparation de Vegetto dans le corps de Majin Boo, confirmé dans les databooks et dans Dragon Ball Daima ?",
    options: [
      "La limite d'une heure des Potaras",
      "Le gaz spécial dans le corps de Majin Boo",
      "L'épuisement de leur énergie en Super Saiyan",
      "La rupture des boucles d'oreilles Potara",
    ],
    correctIndex: 1,
    explanation:
      "Le Daizenshuu 7, le Chōzenshū et Dragon Ball Daima (ép. 1, où Shin et Kibito se font volontairement avaler par Majin Boo pour défusionner) confirment que c'est bien le gaz / l'atmosphère particulière dans le corps de Majin Boo qui a provoqué la séparation.",
    source: "Manga Dragon Ball, Tome 42 / Daizenshuu 7 / Dragon Ball Daima, ép. 1",
  },
  {
    id: "q083",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question: "PIÈGE : Dans le manga original, qui a réellement tué Nappa ?",
    options: ["Son Goku", "Vegeta", "Piccolo", "Ten Shin Han"],
    correctIndex: 1,
    explanation:
      "Goku paralyse Nappa avec son Kaiō-ken, mais c'est Vegeta qui le lance en l'air et le désintègre en le jugeant inutile !",
    source: "Manga Dragon Ball, Tome 19, Chapitre 227",
  },
  {
    id: "q084",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Combien de formes Freezer possède-t-il dans le manga original de 42 tomes (hors Golden/Black) ?",
    options: ["2 formes", "3 formes", "4 formes", "5 formes"],
    correctIndex: 2,
    explanation:
      "Freezer a 4 formes dans les 42 tomes : 1re forme, 2e forme (taureau), 3e forme (allongée) et sa véritable forme originelle (la 4e), qu'il pousse à 100 %, puis reconstruite en Mécha-Freezer.",
    source: "Manga Dragon Ball, Tomes 25 à 28",
  },
  {
    id: "q085",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, quel personnage est le PREMIER à apparaître en Super Saiyan sur Terre ?",
    options: ["Son Goku", "Trunks du Futur", "Vegeta", "Son Gohan"],
    correctIndex: 1,
    explanation:
      "Piège ! Goku se transforme sur Namek, pas sur Terre. Le tout premier à se transformer en Super Saiyan sur Terre est Trunks du Futur face à Mécha-Freezer, juste avant le retour de Goku !",
    source: "Manga Dragon Ball, Tome 28, Chapitre 331",
  },
  {
    id: "q086",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question: "PIÈGE : Dans le manga original, qui tue réellement le Dr. Gero (C-20) ?",
    options: ["Vegeta", "Piccolo", "C-17", "Cell"],
    correctIndex: 2,
    explanation:
      "Dès son réveil dans le laboratoire, C-17 transperce le Dr. Gero, lui arrache la tête et l'écrase sous son pied.",
    source: "Manga Dragon Ball, Tome 30, Chapitre 350",
  },
  {
    id: "q087",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, Son Goku utilise-t-il le Kaiō-ken combiné au Super Saiyan ?",
    options: [
      "Oui, contre Freezer",
      "Oui, contre Cell",
      "Non, jamais dans les 42 tomes",
      "Oui, contre Majin Boo",
    ],
    correctIndex: 2,
    explanation:
      "Le « Super Kaiō-ken » de l'arc Tournoi de l'Au-delà (contre Paikuhan) est un filler d'anime DBZ ; dans le manga original, Goku ne combine jamais Kaiō-ken et Super Saiyan.",
    source: "Manga Dragon Ball (42 tomes) / Vérification canonique",
  },
  {
    id: "q088",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question: "PIÈGE : Comment s'appelle le maître de Mr. Popo ?",
    options: ["Maître Karin", "Le Dieu de la Terre", "Kaiō du Nord", "Enma-daiō"],
    correctIndex: 1,
    explanation:
      "Mr. Popo est l'assistant éternel du Dieu de la Terre au Sanctuaire (Kami, puis Dendé).",
    source: "Manga Dragon Ball, Tome 14, Chapitre 163",
  },
  {
    id: "q089",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, quel personnage a le plus grand nombre de victoires en finale du Tenkaichi Budōkai ?",
    options: ["Son Goku", "Mr. Satan", "Ten Shin Han", "Jackie Chun"],
    correctIndex: 1,
    explanation:
      "Piège ! Son Goku n'a remporté qu'UN seul Tenkaichi Budōkai (le 23e !). Mr. Satan, lui, a gagné le 24e, le 25e (par arrangement avec C-18), puis les 26e et 27e !",
    source: "Manga Dragon Ball, Tomes 5, 11, 16, 37 et 42",
  },
  {
    id: "q090",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, Goku embrasse-t-il Chichi lorsqu'ils se retrouvent avant le Cell Game ?",
    options: [
      "Oui, juste avant le Cell Game",
      "Non, cette scène n'existe pas",
      "Oui, au 23e Tenkaichi Budōkai",
      "Oui, à son retour de Namek",
    ],
    correctIndex: 1,
    explanation:
      "Dans Dragon Ball Super (arc Goku Black), Goku avoue à Vegeta qu'il n'a jamais embrassé personne, ce qui choque Vegeta !",
    source: "Manga Dragon Ball Super, Tome 3 / Manga Original",
  },
  {
    id: "q091",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question: "PIÈGE : Quel est le vrai statut du « Kaiō-ken ×100 » ?",
    options: [
      "Utilisé dans le manga contre Freezer",
      "Mentionné dans une brochure du film Lord Slug",
      "Utilisé dans Dragon Ball Super contre Jiren",
      "Créé pour Dragon Ball GT",
    ],
    correctIndex: 1,
    explanation:
      "Le Kaiō-ken ×100 n'apparaît pas dans le manga : il figure dans la brochure officielle du film DBZ : La Menace de Namek (Lord Slug, 1991).",
    source: "Brochure officielle Toei Anime Fair '91 Spring (Lord Slug)",
  },
  {
    id: "q092",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question: "PIÈGE : Dans le manga original, le Genkidama a-t-il tué Freezer ?",
    options: [
      "Oui, Freezer meurt sur le coup",
      "Non, Freezer y survit",
      "Oui, puis Polunga le ressuscite",
      "Goku ne l'utilise pas sur Namek",
    ],
    correctIndex: 1,
    explanation:
      "Dans les 42 tomes, le Genkidama échoue à achever Vegeta et Freezer ; seul Boo Pur (Kid Boo) est véritablement pulvérisé par un Genkidama !",
    source: "Manga Dragon Ball, Tomes 20, 27 et 42",
  },
  {
    id: "q093",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Quelle est la couleur des cheveux de Trunks dans le manga original dessiné par Akira Toriyama ?",
    options: ["Bleu vif", "Lilas / lavande", "Blond", "Noir"],
    correctIndex: 1,
    explanation:
      "Dans les planches couleur du manga original d'Akira Toriyama, Trunks a les cheveux lilas/lavande (et Bulma passe du violet/lilas au turquoise selon les illustrations).",
    source: "Manga Dragon Ball, Tomes 28 et 36 (planches couleur)",
  },
  {
    id: "q094",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, Goku a-t-il donné un Senzu à Cell avant que Gohan ne le combatte ?",
    options: [
      "Non, c'est un ajout de l'anime",
      "Oui, Goku lui lance un Senzu",
      "C'est Krilin qui le lui donne",
      "Cell vole le sac de Senzus",
    ],
    correctIndex: 1,
    explanation:
      "Oui ! Goku lance bel et bien un Senzu à Cell après avoir abandonné, convaincu que Gohan éveillera sa puissance cachée.",
    source: "Manga Dragon Ball, Tome 34, Chapitre 403",
  },
  {
    id: "q095",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Combien de doigts Piccolo a-t-il par main dans le manga original d'Akira Toriyama ?",
    options: ["5 doigts", "4 doigts", "3 doigts", "6 doigts"],
    correctIndex: 1,
    explanation:
      "Dans le manga original, Piccolo (et les Nameks) ont 4 doigts par main ! L'anime leur en a ajouté un 5e pour des raisons de censure/standardisation télévisée.",
    source: "Manga Dragon Ball, Tomes 14 à 42",
  },
  {
    id: "q096",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question: "PIÈGE : Dans le manga original, Vegeta a-t-il déjà atteint le Super Saiyan 3 ?",
    options: [
      "Oui, contre Kid Boo",
      "Non, jamais dans les 42 tomes",
      "Oui, dans la Salle du Temps",
      "Oui, contre Majin Boo",
    ],
    correctIndex: 1,
    explanation:
      "Vegeta n'utilise jamais le SSJ3 dans les 42 tomes ni dans DBS ; c'est dans Dragon Ball Daima (supervisé par Toriyama) qu'il dévoile enfin son Super Saiyan 3.",
    source: "Manga Dragon Ball (42 tomes) / Dragon Ball Daima",
  },
  {
    id: "q097",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question: "PIÈGE : Qui brise la Z-Sword lors de l'entraînement de Son Gohan au Kaiōshinkai ?",
    options: [
      "Majin Boo d'un coup de poing",
      "Son Goku avec un bloc de Kachi Katchin",
      "Dabra avec sa lame démoniaque",
      "Vegeta lors d'un entraînement",
    ],
    correctIndex: 1,
    explanation:
      "Pour tester le tranchant de la Z-Sword, Shin matérialise le métal le plus dur de l'univers (Kachi Katchin) et Goku le lance : l'épée se brise et libère le Doyen des Kaiōshin !",
    source: "Manga Dragon Ball, Tome 40, Chapitre 479",
  },
  {
    id: "q098",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, quel vœu précis permet de ressusciter les victimes de Vegeta au stade du 25e Tenkaichi Budōkai ?",
    options: [
      "« Ressuscite tout le monde sur Terre »",
      "« Ressuscite les morts d'aujourd'hui, sauf les très méchants »",
      "« Ressuscite uniquement les spectateurs du stade »",
      "« Ressuscite toutes les victimes de Babidi »",
    ],
    correctIndex: 1,
    explanation:
      "Bulma demande à Shenron de ressusciter toutes les personnes mortes ce jour-là, à l'exception des très méchants — ce qui laisse Spopovitch et Yamu morts, mais ressuscite Kibito !",
    source: "Manga Dragon Ball, Tome 39, Chapitre 469",
  },
  {
    id: "q099",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, qui est le seul personnage à avoir vaincu Cell Parfait en combat singulier ?",
    options: ["Son Goku", "Son Gohan", "Vegeta", "Trunks du Futur"],
    correctIndex: 1,
    explanation:
      "Son Gohan (SSJ2) est le seul à pulvériser Cell Super Parfait lors du duel de Kamehameha final (aidé par une diversion de Vegeta).",
    source: "Manga Dragon Ball, Tome 35, Chapitre 416",
  },
  {
    id: "q100",
    difficulty: "trap",
    category: "Questions Pièges",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga Dragon Ball Super, quelle est la vraie raison pour laquelle Goku demande l'organisation du Tournoi du Pouvoir à Zeno ?",
    options: [
      "Pour éliminer les univers faibles",
      "Pour affronter des combattants forts",
      "Sur ordre direct de Beerus",
      "Pour tester l'Ultra Instinct",
    ],
    correctIndex: 1,
    explanation:
      "Le Grand Prêtre révèle que Zeno comptait déjà effacer les 8 univers les plus faibles : en proposant le tournoi, Goku leur a involontairement offert une chance d'être sauvés !",
    source: "Manga Dragon Ball Super, Tome 6, Chapitre 28",
  },
];

export const KNOWLEDGE_QUIZ_BANK: readonly QuizQuestion[] = [
  ...KNOWLEDGE_QUIZ_BANK_CORE.map((q) => ({ ...q, subject: resolveQuestionSubject(q) })),
  ...KNOWLEDGE_QUIZ_BANK_EXTENDED,
];

const SUBJECT_ANSWER_LEAK_RE: Record<QuizSubject, RegExp> = {
  db: /^dragon ball(\s*\((1986|enfance|tankōbon)\))?$/i,
  dbz: /^dragon ball z(\s*anime comics)?$/i,
  dbs: /^dragon ball super(\s*anime comics)?$/i,
  dbgt: /^dragon ball gt(\s*anime comics)?$/i,
  daima: /^dragon ball daima$/i,
  spin_offs: /^(dr\.?\s*slump|jaco le patrouilleur galactique|neko majin|dragon ball gaiden)/i,
  sdbh: /^super dragon ball heroes/i,
  interviews: /^interview\s*\//i,
  databooks: /^(guide officiel|artbook|magazine|dragon ball (kanzenban|sōshūhen|sd)|light novels)/i,
};

/**
 * Returns true if the question asks to identify the series/collection/category itself
 * or if its correct answer trivially equals the subject filter name.
 * Such questions are reserved for "Toutes les matières" (Épreuve Générale) so they
 * never become obvious giveaways when a player filters a specific matière (e.g. DBGT).
 */
export function isGeneralOnlyQuestion(q: QuizQuestion): boolean {
  const txt = q.question;
  if (
    /^À quelle série animée Dragon Ball appartient/i.test(txt) ||
    /^Dans quelle série ou période de la licence se déroule/i.test(txt) ||
    /^À quelle collection officielle appartient/i.test(txt) ||
    /^À quelle catégorie d'ouvrage officiel appartient/i.test(txt)
  ) {
    return true;
  }
  const subj = resolveQuestionSubject(q);
  const ans = String(q.options[q.correctIndex] ?? "").trim();
  return SUBJECT_ANSWER_LEAK_RE[subj].test(ans);
}

export const KNOWLEDGE_QUIZ_SUBJECT_COUNTS: Record<QuizSubject, number> = (() => {
  const counts = Object.fromEntries(QUIZ_SUBJECT_IDS.map((s) => [s, 0])) as Record<
    QuizSubject,
    number
  >;
  for (const q of KNOWLEDGE_QUIZ_BANK) {
    if (isGeneralOnlyQuestion(q)) continue;
    const s = resolveQuestionSubject(q);
    counts[s] = (counts[s] ?? 0) + 1;
  }
  return counts;
})();

export const KNOWLEDGE_QUIZ_MAP: Record<string, QuizQuestion> = Object.fromEntries(
  KNOWLEDGE_QUIZ_BANK.map((q) => [q.id, q]),
);
