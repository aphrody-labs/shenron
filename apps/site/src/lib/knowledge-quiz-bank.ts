// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { KNOWLEDGE_QUIZ_BANK_EXTENDED } from "./knowledge-quiz-bank-extended";

/**
 * Curated bank of 900 verified, sourced Dragon Ball quiz questions (100 per subject across 9 subjects):
 * DB, DBZ, DBS, DBGT, Daima, Dr. Slump/Jaco/Neko Majin, Games/SDBH, Interviews & Databooks/WSJ/V-Jump.
 * Strictly server-only: answer indices are NEVER exposed to the client bundle.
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
    desc: "Contenu des entretiens d'Akira Toriyama, éditeurs, animateurs, seiyū, compositeurs",
  },
  {
    id: "databooks",
    label: "Databooks, WSJ & V-Jump",
    shortLabel: "Databooks",
    desc: "Contenu des Daizenshuu, Chōzenshū, SEG, puissances, cosmologie, économie, V-Jump",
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
  {
    id: "q001",
    difficulty: "easy",
    category: "Manga Original",
    subject: "db",
    timeLimitSec: 15,
    question:
      "Combien d'étoiles possède la Dragon Ball que Son Goku hérite de son grand-père Son Gohan ?",
    options: ["7 étoiles", "4 étoiles", "1 étoile", "3 étoiles"],
    correctIndex: 1,
    explanation:
      "La Sūshinchū (四星球), boule à 4 étoiles, est le souvenir précieux laissé par Son Gohan à Goku.",
    source: "Manga Dragon Ball, Tome 1, Chapitre 1",
  },
  {
    id: "q002",
    difficulty: "easy",
    category: "Manga Original",
    subject: "db",
    timeLimitSec: 15,
    question:
      "Qui est le tout premier adversaire à vaincre Son Goku en finale du 21e Tenkaichi Budōkai ?",
    options: ["Krilin", "Tao Pai Pai", "Jackie Chun (Kame Sennin)", "Ten Shin Han"],
    correctIndex: 2,
    explanation:
      "Kame Sennin, déguisé en Jackie Chun, remporte la finale du 21e tournoi d'un cheveu grâce à ses jambes plus longues.",
    source: "Manga Dragon Ball, Tome 5, Chapitre 53",
  },
  {
    id: "q003",
    difficulty: "easy",
    category: "Techniques",
    subject: "db",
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
    subject: "dbz",
    timeLimitSec: 15,
    question: "Quelle est la planète d'origine de Piccolo et Kami ?",
    options: ["Planète Yardrat", "Planète Sadala", "Planète Vegeta", "Planète Namek"],
    correctIndex: 3,
    explanation:
      "Piccolo et le Tout-Puissant (Kami) sont les deux moitiés d'un Namek envoyé sur Terre lors d'un cataclysme climatique sur Namek.",
    source: "Manga Dragon Ball, Tome 18, Chapitre 214",
  },
  {
    id: "q005",
    difficulty: "easy",
    category: "Techniques",
    subject: "dbz",
    timeLimitSec: 15,
    question: "Quel maître enseigne le Kaiō-ken et le Genkidama à Son Goku ?",
    options: ["Maître Kaiō du Nord", "Mr. Popo", "Maître Karin", "Whis"],
    correctIndex: 0,
    explanation:
      "Au bout du Chemin du Serpent, Kaiō du Nord transmet à Goku ses deux techniques phares : le Kaiō-ken et le Genkidama.",
    source: "Manga Dragon Ball, Tome 18, Chapitres 211–212",
  },
  {
    id: "q006",
    difficulty: "easy",
    category: "Transformations",
    subject: "dbz",
    timeLimitSec: 15,
    question:
      "Quel événement déclenche la toute première transformation de Son Goku en Super Saiyan sur Namek ?",
    options: [
      "La destruction de la Terre",
      "La mort de Piccolo",
      "La mort de Vegeta",
      "La mort de Krilin",
    ],
    correctIndex: 3,
    explanation:
      "Freezer fait exploser Krilin sous les yeux de Goku, provoquant la colère qui éveille le Super Saiyan.",
    source: "Manga Dragon Ball, Tome 27, Chapitre 317",
  },
  {
    id: "q007",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 15,
    question: "Quel est le nom du dragon sacré de la planète Namek ?",
    options: ["Super Shenron", "Toronbo", "Polunga", "Shenron"],
    correctIndex: 2,
    explanation:
      "Polunga (Porunga), créé par le Grand Doyen Saichōrō, exauce trois vœux et ne répond qu'en langue namek.",
    source: "Manga Dragon Ball, Tome 25, Chapitre 292",
  },
  {
    id: "q008",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 15,
    question:
      "Qui tranche Freezer en deux puis le désintègre lors de son arrivée sur Terre avec le Roi Cold ?",
    options: ["Piccolo", "Son Goku", "Vegeta", "Trunks du Futur"],
    correctIndex: 3,
    explanation:
      "Trunks du Futur se transforme en Super Saiyan, découpe Mécha-Freezer à l'épée et l'anéantit d'une vague d'énergie.",
    source: "Manga Dragon Ball, Tome 28, Chapitre 331",
  },
  {
    id: "q009",
    difficulty: "easy",
    category: "Techniques",
    subject: "dbz",
    timeLimitSec: 15,
    question:
      "De quelle technique Piccolo se sert-il pour transpercer à la fois Raditz et Son Goku ?",
    options: ["Chō Bakuretsumaha", "Makankōsappō", "Renzoku Kikōha", "Masenko"],
    correctIndex: 1,
    explanation:
      "Le Makankōsappō (rayon perçant concentré au bout de deux doigts) perfore Raditz maintenu par Goku.",
    source: "Manga Dragon Ball, Tome 17, Chapitre 203",
  },
  {
    id: "q010",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 15,
    question: "Comment s'appelle le scientifique qui a créé les cyborgs C-16, C-17, C-18 et Cell ?",
    options: ["Dr. Hedo", "Dr. Brief", "Dr. Slump", "Dr. Gero"],
    correctIndex: 3,
    explanation:
      "Le Dr. Gero, ancien génie de l'Armée du Ruban Rouge, s'est même transformé lui-même en C-20.",
    source: "Manga Dragon Ball, Tome 29, Chapitre 346",
  },
  {
    id: "q011",
    difficulty: "easy",
    category: "Transformations",
    subject: "dbz",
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
    subject: "dbz",
    timeLimitSec: 15,
    question: "Comment s'appelle la fusion par danse Métamol de Son Goten et Trunks ?",
    options: ["Gogeta", "Gotenks", "Gokhan", "Vegetto"],
    correctIndex: 1,
    explanation:
      "Goten et Trunks maîtrisent la danse Métamol enseignée par Goku et Piccolo pour former Gotenks.",
    source: "Manga Dragon Ball, Tome 40, Chapitre 480",
  },
  {
    id: "q013",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 15,
    question: "Quel objet permet à Son Goku et Vegeta de fusionner en Vegetto face à Majin Boo ?",
    options: ["Les boucles d'oreilles Potara", "La Z-Sword", "Les Dragon Balls", "Le bâton Nyoibō"],
    correctIndex: 0,
    explanation:
      "Le Doyen des Kaiōshin remet ses boucles d'oreilles Potara à Goku pour fusionner avec Vegeta.",
    source: "Manga Dragon Ball, Tome 42, Chapitre 503",
  },
  {
    id: "q014",
    difficulty: "easy",
    category: "Techniques",
    subject: "db",
    timeLimitSec: 15,
    question: "Comment s'appelle le nuage volant offert à Son Goku par Kame Sennin ?",
    options: ["Shunkan Idō", "Nyoibō", "Bansōkō", "Kinto-un"],
    correctIndex: 3,
    explanation: "Seules les personnes au cœur pur peuvent monter sur Kinto-un (le Nuage Magique).",
    source: "Manga Dragon Ball, Tome 1, Chapitre 4",
  },
  {
    id: "q015",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbs",
    timeLimitSec: 15,
    question: "Qui est le Dieu de la Destruction de l'Univers 7 ?",
    options: ["Zeno", "Whis", "Champa", "Beerus"],
    correctIndex: 3,
    explanation:
      "Beerus est le Dieu de la Destruction de l'Univers 7, accompagné de son ange et maître Whis.",
    source: "Film Dragon Ball Z: Battle of Gods / Manga DBS Tome 1",
  },
  {
    id: "q016",
    difficulty: "easy",
    category: "Chronologie & Sagas",
    subject: "dbs",
    timeLimitSec: 15,
    question:
      "Quel est le nom du tournoi multiversel organisé par les deux Zeno dans Dragon Ball Super ?",
    options: [
      "Le Tournoi de Champa",
      "Le Cell Game",
      "Le Tournoi du Pouvoir",
      "Le Tenkaichi Budōkai Intergalactique",
    ],
    correctIndex: 2,
    explanation:
      "Le Tournoi du Pouvoir oppose 8 univers de 10 combattants chacun dans le Monde du Néant.",
    source: "Manga Dragon Ball Super, Tome 6, Chapitre 29",
  },
  {
    id: "q017",
    difficulty: "easy",
    category: "Manga Original",
    subject: "db",
    timeLimitSec: 15,
    question:
      "Quelle graine cultivée par Maître Karin guérit instantanément les blessures et rassasie pour 10 jours ?",
    options: ["Le Fruit de l'Arbre Sacré", "Le Kachi Katchin", "Le Senzu", "La graine Saibaiman"],
    correctIndex: 2,
    explanation: "Les haricots Senzu (仙豆) sont cultivés au sommet de la Tour Karin.",
    source: "Manga Dragon Ball, Tome 8, Chapitre 88",
  },
  {
    id: "q018",
    difficulty: "easy",
    category: "Techniques",
    subject: "dbz",
    timeLimitSec: 15,
    question:
      "Quelle est la technique signature de Krilin capable de trancher presque n'importe quelle matière ?",
    options: ["Kienzan", "Kikōhō", "Taiyōken", "Dodompa"],
    correctIndex: 0,
    explanation:
      "Le Kienzan (disque de ki tranchant) coupe notamment la queue de Freezer sur Namek.",
    source: "Manga Dragon Ball, Tome 19, Chapitre 222",
  },
  {
    id: "q019",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 15,
    question: "Qui est le frère aîné de Son Goku ?",
    options: ["Nappa", "Raditz", "Bardock", "Turles"],
    correctIndex: 1,
    explanation:
      "Raditz arrive sur Terre au début de l'arc Saiyan et révèle à Goku ses origines extraterrestres.",
    source: "Manga Dragon Ball, Tome 17, Chapitre 197",
  },
  {
    id: "q020",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbs",
    timeLimitSec: 15,
    question: "Quel combattant de l'Univers 11 affronte Son Goku au sommet du Tournoi du Pouvoir ?",
    options: ["Jiren", "Toppo", "Kefla", "Hit"],
    correctIndex: 0,
    explanation:
      "Jiren le Gris, membre des Pride Troopers de l'Univers 11, est le dernier adversaire du Tournoi du Pouvoir.",
    source: "Manga Dragon Ball Super, Tomes 7–9",
  },
  {
    id: "q021",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 15,
    question: "Comment s'appelle le fils cadet de Son Goku et Chichi ?",
    options: ["Son Gohan", "Trunks", "Son Goten", "Oob"],
    correctIndex: 2,
    explanation:
      "Son Goten naît après la mort de Goku contre Cell et ressemble trait pour trait à son père enfant.",
    source: "Manga Dragon Ball, Tome 36, Chapitre 424",
  },
  {
    id: "q022",
    difficulty: "easy",
    category: "Techniques",
    subject: "dbz",
    timeLimitSec: 15,
    question: "Sur quelle planète Son Goku apprend-il le Déplacement Instantané (Shunkan Idō) ?",
    options: ["Yardrat", "Namek", "Planète Beerus", "Planète Vegeta"],
    correctIndex: 0,
    explanation:
      "Après l'explosion de Namek, Goku atterrit sur Yardrat et y apprend le Déplacement Instantané.",
    source: "Manga Dragon Ball, Tome 28, Chapitre 336",
  },
  {
    id: "q023",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbs",
    timeLimitSec: 15,
    question: "Qui remporte officiellement le Tournoi du Pouvoir dans Dragon Ball Super ?",
    options: ["C-17", "Freezer", "Vegeta", "Son Goku"],
    correctIndex: 0,
    explanation:
      "C-17 est le dernier combattant debout dans l'arène et souhaite la restauration de tous les univers effacés.",
    source: "Manga Dragon Ball Super, Tome 9, Chapitre 42",
  },
  {
    id: "q024",
    difficulty: "medium",
    category: "Transformations",
    subject: "dbs",
    timeLimitSec: 12,
    question:
      "Pourquoi la transformation divine de Goku Black prend-elle une teinte rosée au lieu du bleu du Super Saiyan Blue ?",
    options: [
      "Parce qu'il porte une bague temporelle",
      "Parce qu'il absorbe le ki de Zamasu immortel",
      "Parce qu'il possède originellement le statut et l'âme d'une vraie divinité (Zamasu)",
      "Parce qu'il utilise le pouvoir des Super Dragon Balls en plein combat",
    ],
    correctIndex: 2,
    explanation:
      "Dans le manga Dragon Ball Super, Zamasu explique que lorsqu'une véritable divinité surpasse le Super Saiyan God dans un corps Saiyan, les cheveux virent au rose au lieu du bleu.",
    source: "Manga Dragon Ball Super, Tome 3, Chapitre 20",
  },
  {
    id: "q025",
    difficulty: "easy",
    category: "Interviews & Coulisses",
    subject: "interviews",
    timeLimitSec: 15,
    question: "Qui est le créateur du manga original Dragon Ball ?",
    options: ["Akira Toriyama", "Eiichirō Oda", "Toyotarō", "Masashi Kishimoto"],
    correctIndex: 0,
    explanation:
      "Akira Toriyama (1955–2024) a écrit et dessiné les 519 chapitres (42 tomes) du manga original de 1984 à 1995.",
    source: "Manga Dragon Ball, Tomes 1 à 42",
  },
  {
    id: "q026",
    difficulty: "medium",
    category: "Manga Original",
    subject: "db",
    timeLimitSec: 12,
    question: "Quel est le premier vœu jamais exaucé par Shenron dans le manga original ?",
    options: [
      "Devenir le roi du monde",
      "La vie éternelle",
      "Une petite culotte de fille",
      "Ressusciter le père d'Upa",
    ],
    correctIndex: 2,
    explanation:
      "Oolong coupe l'herbe sous le pied de Pilaf en demandant une petite culotte avant que ce dernier ne demande à conquérir le monde.",
    source: "Manga Dragon Ball, Tome 2, Chapitre 20",
  },
  {
    id: "q027",
    difficulty: "medium",
    category: "Techniques",
    subject: "db",
    timeLimitSec: 12,
    question: "Qui invente la technique du Taiyōken (Morsure du Soleil) ?",
    options: ["Ten Shin Han", "Son Goku", "Maître Tsuru Sennin", "Krilin"],
    correctIndex: 0,
    explanation:
      "Ten Shin Han utilise le Taiyōken pour la première fois face à Jackie Chun au 22e Tenkaichi Budōkai ; Goku et Krilin la copient ensuite.",
    source: "Manga Dragon Ball, Tome 11, Chapitre 124",
  },
  {
    id: "q028",
    difficulty: "medium",
    category: "Databooks & Lore",
    subject: "databooks",
    timeLimitSec: 12,
    question: "En quelle année (Âge) se déroule la destruction de la planète Vegeta par Freezer ?",
    options: ["Âge 737", "Âge 767", "Âge 749", "Âge 761"],
    correctIndex: 0,
    explanation:
      "Selon la chronologie officielle des Daizenshuu, la planète Vegeta est détruite en l'Âge 737, l'année de la naissance de Son Goku.",
    source: "Daizenshuu 7 — Chronologie Officielle",
  },
  {
    id: "q029",
    difficulty: "medium",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "Combien de temps dure une année passée dans la Salle de l'Esprit et du Temps par rapport au monde extérieur ?",
    options: ["1 semaine", "1 jour", "1 mois", "1 heure"],
    correctIndex: 1,
    explanation:
      "Un jour à l'extérieur équivaut à une année entière (365 jours) dans la Salle de l'Esprit et du Temps.",
    source: "Manga Dragon Ball, Tome 31, Chapitre 366",
  },
  {
    id: "q030",
    difficulty: "medium",
    category: "Techniques",
    subject: "db",
    timeLimitSec: 12,
    question: "Qui a créé la technique du Mafūba destinée à sceller Piccolo Daimaō ?",
    options: ["Kame Sennin", "Ten Shin Han", "Kami (le Tout-Puissant)", "Maître Mutaito"],
    correctIndex: 3,
    explanation:
      "Maître Mutaito, le maître de Kame Sennin et Tsuru Sennin, a créé le Mafūba et donné sa vie pour enfermer Piccolo Daimaō.",
    source: "Manga Dragon Ball, Tome 12, Chapitre 135",
  },
  {
    id: "q031",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 15,
    question: "Quel est le nom du soldat du commando Ginyu capable de figer le temps ?",
    options: ["Burter", "Recoome", "Guldo", "Jeice"],
    correctIndex: 2,
    explanation: "Guldo peut bloquer l'écoulement du temps tant qu'il retient sa respiration.",
    source: "Manga Dragon Ball, Tome 23, Chapitre 273",
  },
  {
    id: "q032",
    difficulty: "medium",
    category: "Databooks & Lore",
    subject: "databooks",
    timeLimitSec: 12,
    question:
      "Quel multiplicateur officiel le Super Saiyan 1 applique-t-il à la puissance de base selon le Super Exciting Guide ?",
    options: ["×20", "×50", "×100", "×10"],
    correctIndex: 1,
    explanation:
      "Le Super Exciting Guide: Story Volume établit officiellement SSJ1 = ×50, SSJ2 = ×2 (×100 base) et SSJ3 = ×4 (×400 base).",
    source: "Super Exciting Guide: Story Volume (2009), p. 62",
  },
  {
    id: "q033",
    difficulty: "medium",
    category: "Interviews & Coulisses",
    subject: "interviews",
    timeLimitSec: 12,
    question: "Quel est le véritable nom humain de C-17 et C-18 révélé par Akira Toriyama ?",
    options: ["Gero et Vomi", "Gamma et Beta", "Jaco et Tights", "Lapis et Lazuli"],
    correctIndex: 3,
    explanation:
      "Akira Toriyama a révélé dans le Dragon Ball Full Color (arc Cyborgs, Vol. 6) que les jumeaux s'appelaient Lapis (C-17) et Lazuli (C-18).",
    source: "Dragon Ball Full Color — Q&A Akira Toriyama (2014)",
  },
  {
    id: "q034",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 15,
    question: "Qui devient le nouveau Dieu de la Terre après la réunification de Piccolo et Kami ?",
    options: ["Son Gohan", "Dendé", "Maître Karin", "Mr. Popo"],
    correctIndex: 1,
    explanation:
      "Goku se téléporte sur Nouvelle Namek et ramène Dendé pour qu'il devienne le nouveau Dieu de la Terre et restaure Shenron.",
    source: "Manga Dragon Ball, Tome 33, Chapitre 393",
  },
  {
    id: "q035",
    difficulty: "medium",
    category: "Techniques",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "Quelle technique Ten Shin Han utilise-t-il pour contenir Cell 2e forme au péril de sa vie ?",
    options: ["Shiyōken", "Dodompa", "Haikyūken", "Shin Kikōhō"],
    correctIndex: 3,
    explanation:
      "Le Shin Kikōhō (Néo-Kikōhō) consomme l'énergie vitale de Ten Shin Han mais parvient à clouer Cell Semi-Parfait au sol.",
    source: "Manga Dragon Ball, Tome 32, Chapitre 373",
  },
  {
    id: "q036",
    difficulty: "medium",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 12,
    question: "Combien de temps dure la fusion Métamol (Gogeta / Gotenks) en conditions normales ?",
    options: ["Éternelle", "30 minutes", "15 minutes", "1 heure"],
    correctIndex: 1,
    explanation:
      "La fusion Métamol dure 30 minutes (elle raccourcit fortement en cas d'immense dépense d'énergie comme le SSJ3).",
    source: "Manga Dragon Ball, Tome 39, Chapitre 469",
  },
  {
    id: "q037",
    difficulty: "easy",
    category: "Dr. Slump & Crossovers",
    subject: "spin_offs",
    timeLimitSec: 15,
    question: "Comment s'appelle la mère biologique de Son Goku ?",
    options: ["Fasha", "Tights", "Gine", "Bulla"],
    correctIndex: 2,
    explanation:
      "Gine est introduite par Akira Toriyama dans Dragon Ball Minus (recueil Jaco le Patrouilleur Galactique) et le film DBS: Broly.",
    source: "Dragon Ball Minus (2014) / DBS: Broly",
  },
  {
    id: "q038",
    difficulty: "medium",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "Quel adversaire Son Goku affronte-t-il lors du tout dernier combat du manga original (28e Tenkaichi Budōkai) ?",
    options: ["Mr. Satan", "Pan", "Vegeta", "Oob"],
    correctIndex: 3,
    explanation:
      "Dix ans après la défaite de Majin Boo, Goku rencontre sa réincarnation humaine, Oob, et part l'entraîner.",
    source: "Manga Dragon Ball, Tome 42, Chapitres 518–519",
  },
  {
    id: "q039",
    difficulty: "medium",
    category: "Techniques",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "Comment s'appelle l'attaque ultime de Vegeta face à Cell Parfait qui détruit la moitié supérieure de son corps ?",
    options: ["Final Explosion", "Galick Gun", "Final Flash", "Big Bang Attack"],
    correctIndex: 2,
    explanation:
      "Vegeta charge le Final Flash en concentrant un rayon étroit pour éviter de détruire la Terre, arrachant le bras et le flanc de Cell.",
    source: "Manga Dragon Ball, Tome 32, Chapitre 384",
  },
  {
    id: "q040",
    difficulty: "easy",
    category: "Manga Original",
    subject: "db",
    timeLimitSec: 15,
    question: "Quel est le nom du garde du corps de l'Empereur Pilaf aux côtés de Mai ?",
    options: ["Oolong", "Puerh", "Yajirobé", "Shū (Soba)"],
    correctIndex: 3,
    explanation:
      "Shū (parfois appelé Soba dans certaines éditions) est le chien ninja fidèle à Pilaf et Mai.",
    source: "Manga Dragon Ball, Tome 2, Chapitre 18",
  },
  {
    id: "q041",
    difficulty: "easy",
    category: "Dr. Slump & Crossovers",
    subject: "spin_offs",
    timeLimitSec: 15,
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
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "Quelle est la gravité artificielle maximale à laquelle Goku s'entraîne dans son vaisseau en route vers Namek ?",
    options: ["300 G", "10 G", "50 G", "100 G"],
    correctIndex: 3,
    explanation:
      "Le vaisseau fabriqué par le Dr. Brief permet d'atteindre jusqu'à 100 G, que Goku maîtrise juste avant d'atterrir sur Namek.",
    source: "Manga Dragon Ball, Tome 23, Chapitre 270",
  },
  {
    id: "q043",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 15,
    question: "Qui coupe la queue de Vegeta transformé en Singe Géant (Ōzaru) sur Terre ?",
    options: ["Krilin", "Yajirobé", "Son Goku", "Son Gohan"],
    correctIndex: 1,
    explanation:
      "Yajirobé surgit de sa cachette et tranche la queue de Vegeta d'un coup de sabre, sauvant Goku.",
    source: "Manga Dragon Ball, Tome 20, Chapitre 235",
  },
  {
    id: "q044",
    difficulty: "medium",
    category: "Transformations",
    subject: "dbs",
    timeLimitSec: 12,
    question:
      "Combien de Saiyans au cœur pur sont nécessaires au total (en comptant le bénéficiaire) pour le rituel du Super Saiyan God ?",
    options: ["5 Saiyans", "4 Saiyans", "7 Saiyans", "6 Saiyans"],
    correctIndex: 3,
    explanation:
      "Cinq Saiyans au cœur pur transmettent leur lumière à un sixième (d'où le rôle décisif de Pan encore dans le ventre de Videl).",
    source: "Film Battle of Gods / Manga DBS Tome 1, Chapitre 4",
  },
  {
    id: "q045",
    difficulty: "medium",
    category: "Manga Original",
    subject: "db",
    timeLimitSec: 12,
    question:
      "Quel combattant élimine Yamcha dès les quarts de finale du 22e Tenkaichi Budōkai en lui brisant la jambe ?",
    options: ["Ten Shin Han", "Shen (Kami)", "Jackie Chun", "Chaozu"],
    correctIndex: 0,
    explanation:
      "Ten Shin Han, alors disciple brutal de l'école de la Grue, brise la jambe de Yamcha malgré la fin du combat.",
    source: "Manga Dragon Ball, Tome 10, Chapitre 117",
  },
  {
    id: "q046",
    difficulty: "medium",
    category: "Techniques",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "Quelle technique de Vegeta lui permet d'imiter la pleine lune pour se transformer en Ōzaru ?",
    options: ["Power Ball", "Moon Flash", "Dirty Fireworks", "Big Bang"],
    correctIndex: 0,
    explanation:
      "Vegeta crée une lune artificielle (Power Ball) émettant des ondes Brutz supérieures à 17 millions de zenos.",
    source: "Manga Dragon Ball, Tome 20, Chapitre 232",
  },
  {
    id: "q047",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 15,
    question:
      "Quel est le nom du démon au service de Babidi dont la salive pétrifie ses adversaires ?",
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
    subject: "dbs",
    timeLimitSec: 12,
    question: "Quel est le numéro de l'univers jumeau de l'Univers 7 (leur somme vaut 13) ?",
    options: ["Univers 1", "Univers 6", "Univers 8", "Univers 11"],
    correctIndex: 1,
    explanation:
      "Les 12 univers fonctionnent par paires dont la somme fait 13 : l'Univers 7 est donc le jumeau de l'Univers 6 (Champa).",
    source: "Manga Dragon Ball Super, Tome 1, Chapitre 6",
  },
  {
    id: "q049",
    difficulty: "easy",
    category: "Manga Original",
    subject: "dbs",
    timeLimitSec: 15,
    question:
      "Quel ennemi du manga Dragon Ball Super vole l'énergie vitale des planètes grâce à sa magie ?",
    options: ["Zamasu", "Gas", "Granola", "Moro"],
    correctIndex: 3,
    explanation:
      "Moro, le Dévoreur de Planètes, s'évade de la prison de la Patrouille Galactique et absorbe l'énergie vitale de Namek.",
    source: "Manga Dragon Ball Super, Tome 10, Chapitre 45",
  },
  {
    id: "q050",
    difficulty: "easy",
    category: "Transformations",
    subject: "dbs",
    timeLimitSec: 15,
    question:
      "Comment s'appelle la forme ultime dévoilée par Freezer à la fin de l'arc Granola dans le manga DBS ?",
    options: ["Golden Freezer Full Power", "Platinum Freezer", "Black Freezer", "Ultra Freezer"],
    correctIndex: 2,
    explanation:
      "Après 10 ans d'entraînement dans une salle temporelle d'une autre dimension, Freezer révèle Black Freezer et met K.O. Goku et Vegeta d'un coup.",
    source: "Manga Dragon Ball Super, Tome 20, Chapitre 87",
  },
  {
    id: "q051",
    difficulty: "hard",
    category: "Databooks & Lore",
    subject: "databooks",
    timeLimitSec: 10,
    question:
      "Quelle est la puissance chiffrée exacte de Son Goku mesurée par Raditz sans ses vêtements lourds lors du Kamehameha ?",
    options: ["1 500", "1 307", "416", "924"],
    correctIndex: 3,
    explanation:
      "Sans vêtements lourds, Goku est à 416 ; en concentrant son Kamehameha, le scouter de Raditz monte jusqu'à 924 (et 1 307 pour Gohan en colère).",
    source: "Manga Dragon Ball, Tome 17, Chapitre 201",
  },
  {
    id: "q052",
    difficulty: "medium",
    category: "Databooks & Lore",
    subject: "dbz",
    timeLimitSec: 12,
    question: "Quelle est l'unité de mesure d'énergie utilisée par Babidi dans son vaisseau ?",
    options: ["Le Kiri", "Le Ki-Point", "Le Scouter", "Le Zeno"],
    correctIndex: 0,
    explanation:
      "Babidi mesure l'énergie en « Kiri » : Goku en Super Saiyan face à Yakon atteint 3 000 Kiri.",
    source: "Manga Dragon Ball, Tome 38, Chapitre 451",
  },
  {
    id: "q053",
    difficulty: "medium",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "De quelle longueur officielle est le Chemin du Serpent (Hebi no Michi) selon l'Enma-daiō ?",
    options: ["100 000 km", "10 000 000 km", "1 000 000 km", "40 000 km"],
    correctIndex: 2,
    explanation:
      "Le Chemin du Serpent mesure environ 1 million de kilomètres jusqu'à la planète de Kaiō du Nord.",
    source: "Manga Dragon Ball, Tome 18, Chapitre 205",
  },
  {
    id: "q054",
    difficulty: "hard",
    category: "Databooks & Lore",
    subject: "databooks",
    timeLimitSec: 10,
    question:
      "Combien de zenos d'ondes Brutz sont nécessaires pour déclencher la transformation en Singe Géant (Ōzaru) ?",
    options: ["50 millions", "1 million", "Plus de 17 millions", "10 millions"],
    correctIndex: 2,
    explanation:
      "Vegeta explique qu'il faut absorber plus de 17 millions de zenos d'ondes Brutz via la rétine pour se transformer en Ōzaru.",
    source: "Manga Dragon Ball, Tome 20, Chapitre 232",
  },
  {
    id: "q055",
    difficulty: "hard",
    category: "Databooks & Lore",
    subject: "databooks",
    timeLimitSec: 10,
    question:
      "Quelle est la puissance de combat affichée par le scouter de Ginyu lorsque Son Goku déploie son Kaiō-ken sur Namek ?",
    options: ["90 000", "180 000", "120 000", "250 000"],
    correctIndex: 1,
    explanation:
      "Le scouter de Ginyu (qui est lui-même à 120 000 max) monte jusqu'à 180 000 face à Goku en Kaiō-ken.",
    source: "Manga Dragon Ball, Tome 24, Chapitre 284",
  },
  {
    id: "q056",
    difficulty: "medium",
    category: "Chronologie & Sagas",
    subject: "dbz",
    timeLimitSec: 12,
    question: "Combien de jours avant le Cell Game Cell annonce-t-il son tournoi à la télévision ?",
    options: ["10 jours", "3 jours", "14 jours", "7 jours"],
    correctIndex: 0,
    explanation:
      "Cell annonce que le Cell Game aura lieu dans 10 jours à midi (17 mai de l'Âge 767, puis 9 jours restants dès le lendemain).",
    source: "Manga Dragon Ball, Tome 33, Chapitre 389",
  },
  {
    id: "q057",
    difficulty: "medium",
    category: "Manga Original",
    subject: "dbs",
    timeLimitSec: 12,
    question: "Quel est le nom du Dragon Sacré de la planète Cereal dans Dragon Ball Super ?",
    options: ["Super Shenron", "Polunga", "Monaito", "Toronbo"],
    correctIndex: 3,
    explanation:
      "Toronbo est le dragon créé par le Namek Monaito sur la planète Cereal ; il ne nécessite que deux Dragon Balls.",
    source: "Manga Dragon Ball Super, Tome 16, Chapitre 69",
  },
  {
    id: "q058",
    difficulty: "hard",
    category: "Techniques",
    subject: "dbs",
    timeLimitSec: 10,
    question: "Quelle technique de Yardrat Vegeta apprend-il auprès de Pybara pour contrer Moro ?",
    options: [
      "La Fission Spirituelle Forcée",
      "Le Gigantisme Spirituel",
      "Le Saut Dimensionnel",
      "Le clonage parfait",
    ],
    correctIndex: 0,
    explanation:
      "La Fission Spirituelle Forcée permet à Vegeta d'arracher à Moro toute l'énergie qu'il a volée et absorbée.",
    source: "Manga Dragon Ball Super, Tome 14, Chapitre 61",
  },
  {
    id: "q059",
    difficulty: "hard",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 10,
    question:
      "Quel est le véritable nom du fils de Katats avant sa séparation en Kami et Piccolo Daimaō ?",
    options: ["Son nom n'est jamais établi", "Tsuno", "Slug", "Saichōrō"],
    correctIndex: 0,
    explanation:
      "Le manga ne révèle jamais le prénom du fils de Katats ; il est uniquement désigné comme « le fils de Katats » (カタッツの子).",
    source: "Manga Dragon Ball, Tome 22, Chapitre 265",
  },
  {
    id: "q060",
    difficulty: "medium",
    category: "Databooks & Lore",
    subject: "databooks",
    timeLimitSec: 12,
    question:
      "Quelle puissance Freezer annonce-t-il atteindre sous sa 2e forme (taureau) sur Namek ?",
    options: ["2 500 000", "530 000", "3 000 000", "Plus de 1 000 000"],
    correctIndex: 3,
    explanation:
      "Freezer est à 530 000 en 1re forme, puis déclare dépasser 1 million de puissance dès sa 2e forme.",
    source: "Manga Dragon Ball, Tome 25, Chapitre 296",
  },
  {
    id: "q061",
    difficulty: "medium",
    category: "Manga Original",
    subject: "db",
    timeLimitSec: 12,
    question:
      "Comment s'appelle le démon envoyé par Piccolo Daimaō qui tue Krilin juste après le 22e Tenkaichi Budōkai ?",
    options: ["Piano", "Drum", "Cymbal", "Tambourine"],
    correctIndex: 3,
    explanation:
      "Tambourine tue Krilin pour voler la liste des participants au tournoi et la boule à 4 étoiles.",
    source: "Manga Dragon Ball, Tome 12, Chapitre 135",
  },
  {
    id: "q062",
    difficulty: "medium",
    category: "Techniques",
    subject: "db",
    timeLimitSec: 12,
    question:
      "Lors de la finale du 23e Tenkaichi Budōkai contre Piccolo, quelle variante insolite du Kamehameha Son Goku utilise-t-il pour se propulser dans les airs ?",
    options: [
      "Un Kamehameha téléporté",
      "Un Kamehameha tiré depuis la bouche",
      "Un Kamehameha tiré avec les pieds",
      "Un Kamehameha divisé en deux sphères",
    ],
    correctIndex: 2,
    explanation:
      "Au 23e Tenkaichi Budōkai, Goku projette un Kamehameha avec ses pieds pour se propulser dans les airs face à Piccolo Jr.",
    source: "Manga Dragon Ball, Tome 16, Chapitre 188",
  },
  {
    id: "q063",
    difficulty: "hard",
    category: "Chronologie & Sagas",
    subject: "dbz",
    timeLimitSec: 10,
    question:
      "Quelle était la durée maximale cumulée qu'une personne pouvait passer dans la Salle de l'Esprit et du Temps dans le manga original ?",
    options: ["1 jour (1 an)", "2 jours (2 ans)", "3 jours (3 ans)", "Aucune limite"],
    correctIndex: 1,
    explanation:
      "Dans le manga original (arc Cell), la limite était de 48 heures (2 ans) par vie, avant que Dendé ne la réaménage dans DBS.",
    source: "Manga Dragon Ball, Tome 33, Chapitre 390",
  },
  {
    id: "q064",
    difficulty: "medium",
    category: "Manga Original",
    subject: "db",
    timeLimitSec: 12,
    question:
      "Quel dirigeant de l'Armée du Ruban Rouge cherche secrètement les Dragon Balls dans le seul but de grandir de quelques centimètres ?",
    options: ["Général Blue", "Officier Black", "Commandant Red", "Colonel Silver"],
    correctIndex: 2,
    explanation:
      "Le Commandant Red veut secrètement utiliser les Dragon Balls pour devenir plus grand ; furieux, l'Officier Black l'abat.",
    source: "Manga Dragon Ball, Tome 8, Chapitre 94",
  },
  {
    id: "q065",
    difficulty: "hard",
    category: "Databooks & Lore",
    subject: "dbs",
    timeLimitSec: 10,
    question:
      "Quels sont les quatre univers exemptés du Tournoi du Pouvoir grâce à leur niveau moyen de mortels élevé ?",
    options: [
      "Univers 1, 5, 8 et 12",
      "Univers 1, 4, 9 et 12",
      "Univers 1, 2, 11 et 12",
      "Univers 3, 5, 8 et 10",
    ],
    correctIndex: 0,
    explanation:
      "Les Univers 1, 5, 8 et 12 dépassent la note de 7 et ne risquent pas l'effacement lors du Tournoi du Pouvoir.",
    source: "Manga Dragon Ball Super, Tome 6, Chapitre 28",
  },
  {
    id: "q066",
    difficulty: "medium",
    category: "Manga Original",
    subject: "db",
    timeLimitSec: 12,
    question:
      "Quel guerrier tue Cymbal, l'un des enfants de Piccolo Daimaō, avant de le faire griller ?",
    options: ["Kame Sennin", "Yajirobé", "Son Goku", "Ten Shin Han"],
    correctIndex: 1,
    explanation:
      "Yajirobé tranche Cymbal en deux au sabre et le mange rôti au grand étonnement de Goku.",
    source: "Manga Dragon Ball, Tome 12, Chapitre 140",
  },
  {
    id: "q067",
    difficulty: "medium",
    category: "Transformations",
    subject: "dbs",
    timeLimitSec: 12,
    question:
      "Comment s'appelle la forme divine de Vegeta développée dans DBS (arc Granola) et alimentée par son instinct de destruction ?",
    options: ["Ultra Ego", "Super Saiyan Royal", "Hakai Shin Mode", "Ultra Instinct"],
    correctIndex: 0,
    explanation:
      "Vegeta baptise lui-même sa forme divine « Ultra Ego » (我儘の極意, Wagamama no Gokui) face à Granola.",
    source: "Manga Dragon Ball Super, Tome 17, Chapitre 74",
  },
  {
    id: "q068",
    difficulty: "easy",
    category: "Manga Original",
    subject: "db",
    timeLimitSec: 15,
    question: "Qui a fabriqué le Dragon Radar ?",
    options: ["Dr. Brief", "Dr. Gero", "Bulma", "Pilaf"],
    correctIndex: 2,
    explanation:
      "Bulma a conçu elle-même le Dragon Radar à l'âge de 16 ans après avoir trouvé la boule à 2 étoiles dans sa cave.",
    source: "Manga Dragon Ball, Tome 1, Chapitre 1",
  },
  {
    id: "q069",
    difficulty: "hard",
    category: "Databooks & Lore",
    subject: "dbs",
    timeLimitSec: 10,
    question:
      "Comment s'appelle le créateur des Super Dragon Balls mentionné dans Dragon Ball Super ?",
    options: ["Katats", "Zalama", "Zeno", "Grand Prêtre"],
    correctIndex: 1,
    explanation:
      "Le Dieu Dragon Zalama a créé les Super Dragon Balls (de la taille d'une planète) en l'an 41 du calendrier divin.",
    source: "Manga Dragon Ball Super, Tome 1, Chapitre 7",
  },
  {
    id: "q070",
    difficulty: "hard",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 10,
    question:
      "Quel est le nom du garde du corps namek du Grand Doyen Saichōrō qui fusionne avec Piccolo sur Namek ?",
    options: ["Cargo", "Moori", "Nail", "Tsuno"],
    correctIndex: 2,
    explanation:
      "Nail, unique Namek de type guerrier de sa génération (puissance 42 000), fusionne avec Piccolo agonisant pour rivaliser avec Freezer.",
    source: "Manga Dragon Ball, Tome 25, Chapitre 295",
  },
  {
    id: "q071",
    difficulty: "medium",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "Sous quel nom le Kaiōshin de l'Est s'inscrit-il au 25e Tenkaichi Budōkai aux côtés de Kibito ?",
    options: ["Shin", "Rō Kaiōshin", "Zamasu", "Gowasu"],
    correctIndex: 0,
    explanation:
      "Dans le manga original, le Kaiōshin de l'Est s'inscrit au tournoi sous le nom de « Shin ».",
    source: "Manga Dragon Ball, Tome 37, Chapitre 438",
  },
  {
    id: "q072",
    difficulty: "medium",
    category: "Manga Original",
    subject: "db",
    timeLimitSec: 12,
    question:
      "Dans la grotte sous-marine des pirates (arc Ruban Rouge), quel trésor Bulma tente-t-elle d'emporter avant l'effondrement ?",
    options: [
      "Un coffre de pièces de zeni",
      "Une couronne en or massif",
      "Un gros diamant",
      "Un sabre de pirate",
    ],
    correctIndex: 2,
    explanation:
      "Dans la salle au trésor des pirates, Bulma repère et emporte un énorme diamant avant l'effondrement de la grotte.",
    source: "Manga Dragon Ball, Tome 7, Chapitre 77",
  },
  {
    id: "q073",
    difficulty: "hard",
    category: "Chronologie & Sagas",
    subject: "db",
    timeLimitSec: 10,
    question:
      "Combien de fois au total le Tenkaichi Budōkai est-il disputé dans les 42 tomes du manga original ?",
    options: ["5 tournois", "4 tournois", "3 tournois", "6 tournois"],
    correctIndex: 0,
    explanation:
      "Cinq tournois apparaissent dans les 42 tomes : les 21e, 22e, 23e, 25e (arc Boo) et 28e (épilogue avec Oob).",
    source: "Manga Dragon Ball, Tomes 4, 10, 14, 37 et 42",
  },
  {
    id: "q074",
    difficulty: "medium",
    category: "Manga Original",
    subject: "dbz",
    timeLimitSec: 12,
    question: "Comment s'appelle le chien adopté par Mr. Satan et Majin Boo ?",
    options: ["Icarus", "Puerh", "Bee", "Shū"],
    correctIndex: 2,
    explanation:
      "Bee (Béé) est le chiot blessé soigné par Majin Boo ; sa blessure par un tireur provoque l'expulsion du Boo Maléfique.",
    source: "Manga Dragon Ball, Tome 40, Chapitre 484",
  },
  {
    id: "q075",
    difficulty: "medium",
    category: "Databooks & Lore",
    subject: "dbs",
    timeLimitSec: 12,
    question: "Quelle est la langue nécessaire pour prononcer un vœu à Super Shenron ?",
    options: ["La Langue des Dieux", "Le Namek", "N'importe quelle langue", "Le japonais ancien"],
    correctIndex: 0,
    explanation:
      "Seule la Langue des Dieux (parlée par les Anges et le Grand Prêtre) permet de formuler un vœu à Super Shenron.",
    source: "Manga Dragon Ball Super, Tome 2, Chapitre 13",
  },
  {
    id: "q076",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original de 42 tomes, combien de fois Krilin meurt-il réellement ?",
    options: ["2 fois", "4 fois", "1 fois", "3 fois"],
    correctIndex: 3,
    explanation:
      "Piège classique ! Krilin meurt 3 fois dans les 42 tomes : tué par Tambourine (T.12), tué par Freezer sur Namek (T.27), puis transformé en chocolat et mangé par Super Boo (T.41).",
    source: "Manga Dragon Ball, Tomes 12, 27 et 41",
  },
  {
    id: "q077",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question: "PIÈGE : Combien de fois Son Goku meurt-il dans les 42 tomes du manga original ?",
    options: ["4 fois", "2 fois", "1 fois", "3 fois"],
    correctIndex: 1,
    explanation:
      "Seulement 2 fois ! Contre Raditz (Makankōsappō de Piccolo, T.17) et contre l'autodestruction de Cell (T.35). Sa mort cardiaque n'a lieu que dans la timeline de Trunks du Futur.",
    source: "Manga Dragon Ball, Tomes 17 et 35",
  },
  {
    id: "q078",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "db",
    timeLimitSec: 12,
    question: "PIÈGE : Qui détruit la Lune en premier dans le manga Dragon Ball ?",
    options: ["Jackie Chun", "Piccolo", "Vegeta", "Son Goku Ōzaru"],
    correctIndex: 0,
    explanation:
      "Jackie Chun détruit la Lune d'un Kamehameha Max au 21e Tenkaichi Budōkai (T.5). Kami la recrée ensuite, puis Piccolo la détruit une seconde fois pendant l'entraînement de Gohan (T.18).",
    source: "Manga Dragon Ball, Tome 5, Chapitre 51",
  },
  {
    id: "q079",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, quel seuil exact Vegeta crie-t-il en lisant la puissance de Goku sur Terre (souvent déformé en « Over 9 000 ») ?",
    options: ["Plus de 8 000", "Plus de 9 000", "Plus de 10 000", "Plus de 5 000"],
    correctIndex: 0,
    explanation:
      "Dans le manga japonais original (Tome 19, Chapitre 224) et en VF fidèle, Vegeta s'exclame « Plus de 8 000 ! » ; le célèbre « Over 9 000 » provient d'une adaptation du doublage anglais.",
    source: "Manga Dragon Ball, Tome 19, Chapitre 224",
  },
  {
    id: "q080",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, Vegeta a-t-il déjà remporté un combat officiel en 1 contre 1 contre Son Goku ?",
    options: [
      "Oui, sur Terre face à Goku",
      "Non, jamais en un contre un",
      "Oui, lors de la saga Majin Boo",
      "Oui, uniquement sur Namek",
    ],
    correctIndex: 0,
    explanation:
      "Piège ! Sur Terre, en 1v1, Vegeta Ōzaru brise tous les os de Goku (sauvé par Yajirobé, Gohan et Krilin). Et dans le film DBS: Super Hero, Vegeta bat aussi Goku en sparring pur.",
    source: "Manga Dragon Ball, Tome 20 / Film DBS: Super Hero",
  },
  {
    id: "q081",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "PIÈGE : Quel est le véritable nom du « Super Saiyan 2 » lorsqu'il apparaît pour la première fois chez Gohan ?",
    options: [
      "Super Saiyan Full Power",
      "Aucun nom officiel à ce moment",
      "Super Saiyan 2",
      "Super Saiyan Ultime",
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
    subject: "daima",
    timeLimitSec: 12,
    question:
      "PIÈGE : Qu'est-ce qui provoque la séparation de Vegetto dans le corps de Majin Boo, confirmé dans les databooks et dans Dragon Ball Daima ?",
    options: [
      "Le gaz spécial dans le corps de Majin Boo",
      "L'épuisement de leur énergie en Super Saiyan",
      "La rupture des boucles d'oreilles Potara",
      "La limite d'une heure des Potaras",
    ],
    correctIndex: 0,
    explanation:
      "Le Daizenshuu 7, le Chōzenshū et Dragon Ball Daima (ép. 1, où Shin et Kibito se font volontairement avaler par Majin Boo pour défusionner) confirment que c'est bien le gaz dans le corps de Majin Boo qui a provoqué la séparation.",
    source: "Manga Dragon Ball, Tome 42 / Daizenshuu 7 / Dragon Ball Daima, ép. 1",
  },
  {
    id: "q083",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question: "PIÈGE : Dans le manga original, qui a réellement tué Nappa ?",
    options: ["Son Goku", "Vegeta", "Piccolo", "Ten Shin Han"],
    correctIndex: 1,
    explanation:
      "Goku paralyse Nappa avec son Kaiō-ken, mais c'est Vegeta qui le lance en l'air et le désintègre en le jugeant inutile.",
    source: "Manga Dragon Ball, Tome 19, Chapitre 227",
  },
  {
    id: "q084",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "PIÈGE : Combien de formes biologiques Freezer possède-t-il sur Namek dans le manga original (hors Mécha-Freezer) ?",
    options: ["3 formes", "4 formes", "5 formes", "2 formes"],
    correctIndex: 1,
    explanation:
      "Freezer possède 4 formes biologiques sur Namek : 1re forme, 2e forme (taureau), 3e forme (allongée) et sa véritable forme originelle (la 4e), qu'il pousse à 100 %.",
    source: "Manga Dragon Ball, Tomes 25 à 27",
  },
  {
    id: "q085",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, quel personnage est le PREMIER à apparaître en Super Saiyan sur Terre ?",
    options: ["Son Goku", "Son Gohan", "Vegeta", "Trunks du Futur"],
    correctIndex: 3,
    explanation:
      "Piège ! Goku se transforme sur Namek, pas sur Terre. Le tout premier à se transformer en Super Saiyan sur Terre est Trunks du Futur face à Mécha-Freezer, juste avant le retour de Goku.",
    source: "Manga Dragon Ball, Tome 28, Chapitre 331",
  },
  {
    id: "q086",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question: "PIÈGE : Dans le manga original, qui tue réellement le Dr. Gero (C-20) ?",
    options: ["Cell", "C-17", "Vegeta", "Piccolo"],
    correctIndex: 1,
    explanation:
      "Dès son réveil dans le laboratoire, C-17 transperce le Dr. Gero, lui arrache la tête et l'écrase sous son pied.",
    source: "Manga Dragon Ball, Tome 30, Chapitre 350",
  },
  {
    id: "q087",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, Son Goku utilise-t-il le Kaiō-ken combiné au Super Saiyan ?",
    options: [
      "Oui, contre Cell",
      "Oui, contre Majin Boo",
      "Non, jamais dans les 42 tomes",
      "Oui, contre Freezer",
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
    subject: "db",
    timeLimitSec: 12,
    question:
      "PIÈGE : Qui a façonné physiquement la statuette originelle de Shenron à laquelle Kami a ensuite insufflé la vie ?",
    options: ["Le Grand Doyen Saichōrō", "Maître Karin", "Kami lui-même", "Mr. Popo"],
    correctIndex: 3,
    explanation:
      "Contrairement à une idée reçue, c'est Mr. Popo qui a sculpté le modèle de Shenron ; Kami y a ensuite insufflé la vie pour créer le Dragon Sacré terrestre.",
    source: "Dragon Ball Full Color Q&A (Saiyan Vol. 3 & Cell Vol. 5) / Daizenshuu 7",
  },
  {
    id: "q089",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "db",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, quel personnage a le plus grand nombre de victoires en finale du Tenkaichi Budōkai ?",
    options: ["Mr. Satan", "Son Goku", "Ten Shin Han", "Jackie Chun"],
    correctIndex: 0,
    explanation:
      "Piège ! Son Goku n'a remporté qu'un seul Tenkaichi Budōkai (le 23e). Mr. Satan, lui, a gagné le 24e, le 25e (par arrangement avec C-18), puis les 26e et 27e.",
    source: "Manga Dragon Ball, Tomes 5, 11, 16, 37 et 42",
  },
  {
    id: "q090",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbs",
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
      "Dans Dragon Ball Super (arc Goku Black), Goku avoue à Vegeta qu'il n'a jamais embrassé personne, ce qui stupéfie Vegeta.",
    source: "Manga Dragon Ball Super, Tome 3 / Manga Original",
  },
  {
    id: "q091",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "databooks",
    timeLimitSec: 12,
    question: "PIÈGE : Quel est le vrai statut du « Kaiō-ken ×100 » ?",
    options: [
      "Utilisé dans Dragon Ball Super contre Jiren",
      "Créé pour Dragon Ball GT",
      "Mentionné dans une brochure du film Lord Slug",
      "Utilisé dans le manga contre Freezer",
    ],
    correctIndex: 2,
    explanation:
      "Le Kaiō-ken ×100 n'apparaît pas dans le manga : il figure uniquement dans la brochure officielle du film DBZ : La Menace de Namek (Lord Slug, 1991).",
    source: "Brochure officielle Toei Anime Fair '91 Spring (Lord Slug)",
  },
  {
    id: "q092",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question: "PIÈGE : Dans le manga original, le Genkidama a-t-il tué Freezer ?",
    options: [
      "Oui, puis Polunga le ressuscite",
      "Oui, Freezer meurt sur le coup",
      "Goku ne l'utilise pas sur Namek",
      "Non, Freezer y survit",
    ],
    correctIndex: 3,
    explanation:
      "Dans les 42 tomes, le Genkidama échoue à achever Vegeta et Freezer ; seul Boo Pur (Kid Boo) est véritablement pulvérisé par un Genkidama.",
    source: "Manga Dragon Ball, Tomes 20, 27 et 42",
  },
  {
    id: "q093",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "PIÈGE : Quelle est la couleur des cheveux de Trunks dans le manga original dessiné par Akira Toriyama ?",
    options: ["Bleu vif", "Blond", "Lilas / lavande", "Noir"],
    correctIndex: 2,
    explanation:
      "Dans les planches couleur du manga original d'Akira Toriyama, Trunks a les cheveux lilas/lavande (la teinte bleue ne vient que de Dragon Ball Super).",
    source: "Manga Dragon Ball, Tomes 28 et 36 (planches couleur)",
  },
  {
    id: "q094",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, Goku a-t-il donné un Senzu à Cell avant que Gohan ne le combatte ?",
    options: [
      "Oui, Goku lui lance un Senzu",
      "C'est Krilin qui le lui donne",
      "Cell vole le sac de Senzus",
      "Non, c'est un ajout de l'anime",
    ],
    correctIndex: 0,
    explanation:
      "Oui ! Goku lance bel et bien un Senzu à Cell après avoir abandonné, convaincu que Gohan éveillera sa puissance cachée.",
    source: "Manga Dragon Ball, Tome 34, Chapitre 403",
  },
  {
    id: "q095",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "PIÈGE : Combien de doigts Piccolo a-t-il par main dans le manga original d'Akira Toriyama ?",
    options: ["3 doigts", "5 doigts", "6 doigts", "4 doigts"],
    correctIndex: 3,
    explanation:
      "Dans le manga original, Piccolo (et les Nameks) ont 4 doigts par main ! L'anime leur en a ajouté un 5e pour la diffusion télévisée.",
    source: "Manga Dragon Ball, Tomes 14 à 42",
  },
  {
    id: "q096",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "daima",
    timeLimitSec: 12,
    question: "PIÈGE : Dans le manga original, Vegeta a-t-il déjà atteint le Super Saiyan 3 ?",
    options: [
      "Non, jamais dans les 42 tomes",
      "Oui, contre Kid Boo",
      "Oui, dans la Salle du Temps",
      "Oui, contre Majin Boo",
    ],
    correctIndex: 0,
    explanation:
      "Vegeta n'utilise jamais le SSJ3 dans les 42 tomes ni dans DBS ; c'est dans Dragon Ball Daima (supervisé par Toriyama) qu'il dévoile enfin son Super Saiyan 3.",
    source: "Manga Dragon Ball (42 tomes) / Dragon Ball Daima",
  },
  {
    id: "q097",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question: "PIÈGE : Qui brise la Z-Sword lors de l'entraînement de Son Gohan au Kaiōshinkai ?",
    options: [
      "Vegeta lors d'un entraînement",
      "Dabra avec sa lame démoniaque",
      "Majin Boo d'un coup de poing",
      "Son Goku avec un bloc de Kachi Katchin",
    ],
    correctIndex: 3,
    explanation:
      "Pour tester le tranchant de la Z-Sword, Shin matérialise le métal le plus dur de l'univers (Kachi Katchin) et Goku le lance : l'épée se brise et libère le Doyen des Kaiōshin.",
    source: "Manga Dragon Ball, Tome 40, Chapitre 479",
  },
  {
    id: "q098",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original, quel vœu précis permet de ressusciter les victimes de Vegeta au stade du 25e Tenkaichi Budōkai ?",
    options: [
      "« Ressuscite uniquement les spectateurs du stade »",
      "« Ressuscite les morts d'aujourd'hui, sauf les très méchants »",
      "« Ressuscite toutes les victimes de Babidi »",
      "« Ressuscite tout le monde sur Terre »",
    ],
    correctIndex: 1,
    explanation:
      "Bulma demande à Shenron de ressusciter toutes les personnes mortes ce jour-là, à l'exception des très méchants — ce qui laisse Spopovitch et Yamu morts, mais ressuscite Kibito.",
    source: "Manga Dragon Ball, Tome 39, Chapitre 469",
  },
  {
    id: "q099",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbz",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga original (arc Cyborgs), quel androïde parvient effectivement à vaincre Son Goku en duel avant l'arrivée de Vegeta ?",
    options: ["C-19", "C-16", "C-18", "C-17"],
    correctIndex: 0,
    explanation:
      "Affaibli en plein combat par son virus cardiaque, Goku Super Saiyan s'effondre et se fait vider de son énergie par C-19, qui remporte le duel avant d'être détruit par Vegeta.",
    source: "Manga Dragon Ball, Tome 29, Chapitres 341–343",
  },
  {
    id: "q100",
    difficulty: "trap",
    category: "Questions Pièges",
    subject: "dbs",
    timeLimitSec: 12,
    question:
      "PIÈGE : Dans le manga Dragon Ball Super, quelle est la vraie raison pour laquelle Goku demande l'organisation du Tournoi du Pouvoir à Zeno ?",
    options: [
      "Pour affronter des combattants forts",
      "Sur ordre direct de Beerus",
      "Pour tester l'Ultra Instinct",
      "Pour éliminer les univers faibles",
    ],
    correctIndex: 0,
    explanation:
      "Le Grand Prêtre révèle que Zeno comptait déjà effacer les 8 univers les plus faibles : en proposant le tournoi pour se battre, Goku leur a involontairement offert une chance d'être sauvés.",
    source: "Manga Dragon Ball Super, Tome 6, Chapitre 28",
  },
] as const;

export const KNOWLEDGE_QUIZ_BANK: readonly QuizQuestion[] = [
  ...KNOWLEDGE_QUIZ_BANK_CORE,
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
