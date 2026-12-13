// SPDX-License-Identifier: Apache-2.0
/**
 * Curated canonical daily quiz questions for the homepage.
 * Every question and explanation is strictly anchored in the original 42-volume manga
 * or verified archival interviews present in this repository.
 */
export interface DailyQuizEntry {
  id: string;
  question: { fr: string; en: string; ja: string };
  choices: {
    fr: readonly [string, string, string, string];
    en: readonly [string, string, string, string];
    ja: readonly [string, string, string, string];
  };
  correctIndex: 0 | 1 | 2 | 3;
  explanation: { fr: string; en: string; ja: string };
  source: { fr: string; en: string; ja: string };
  href: string;
}

export const HOME_DAILY_QUIZ: readonly DailyQuizEntry[] = [
  {
    id: "kamehameha-first-master",
    question: {
      fr: "Dans le manga original, qui exécute le tout premier Kamehameha pour éteindre l'incendie du mont Frypan ?",
      en: "In the original manga, who performs the very first Kamehameha to extinguish Fire Mountain?",
      ja: "原作漫画で、フライパン山の火を消すために初めてかめはめ波を放ったのは誰？",
    },
    choices: {
      fr: ["Son Goku", "Kamé Sennin", "Son Gohan (grand-père)", "Gyūmaō"],
      en: ["Son Goku", "Kame-Sennin", "Grandpa Gohan", "Ox-King"],
      ja: ["孫悟空", "亀仙人", "孫悟飯（育ての親）", "牛魔王"],
    },
    correctIndex: 1,
    explanation: {
      fr: "Kamé Sennin déploie le Kamehameha devant Son Goku, qui parvient aussitôt à l'imiter sur une voiture — alors que le maître avait mis 50 ans à le maîtriser.",
      en: "Kame-Sennin unleashes the Kamehameha in front of Goku, who immediately mimics it on a car—despite the master spending 50 years learning it.",
      ja: "亀仙人がフライパン山に向けて放った直後、50年かけて習得した技を悟空が一発で見よう見まねで再現します。",
    },
    source: {
      fr: "Manga original, Tome 2 — Chapitres 14 & 15",
      en: "Original Manga, Vol. 2 — Chapters 14 & 15",
      ja: "原作単行本2巻・其之十四〜十五",
    },
    href: "/wiki/techniques",
  },
  {
    id: "nakazawa-hardest-sculpt",
    question: {
      fr: "Selon le sculpteur officiel Hiroyuki Nakazawa (30th Anniversary Super History Book, p. 197), quel personnage a été le plus difficile à sculpter en 3D ?",
      en: "According to official sculptor Hiroyuki Nakazawa (30th Anniversary Super History Book, p. 197), which character was the hardest to sculpt in 3D?",
      ja: "原型師・中澤博之氏が『超史集』197頁で「過去一番難しかった」と語ったキャラクターは？",
    },
    choices: {
      fr: ["Cell forme parfaite", "Yajirobe", "Son Goku Super Saiyan 3", "Freezer forme finale"],
      en: ["Perfect Cell", "Yajirobe", "Super Saiyan 3 Goku", "Final Form Frieza"],
      ja: ["完全体セル", "ヤジロベー", "超サイヤ人3孫悟空", "最終形態フリーザ"],
    },
    correctIndex: 1,
    explanation: {
      fr: "Yajirobe ! Dessiné tout en contours au début du manga, sa coiffure en pointes était très complexe à traduire en volume 3D.",
      en: "Yajirobe! Drawn mostly with bold outlines early in the manga, his spiky hairstyle was surprisingly difficult to translate into 3D.",
      ja: "ヤジロベーです。初期のキャラクターは輪郭だけで構成されており、ギザギザの髪型の立体構造を想像するのが難しかったと語っています。",
    },
    source: {
      fr: "30th Anniversary Super History Book, p. 197",
      en: "30th Anniversary Super History Book, p. 197",
      ja: "30th Anniversary 超史集（197頁）",
    },
    href: "/wiki/interviews/30th-anniversary-creator-interview-197",
  },
  {
    id: "ssj-first-chapter",
    question: {
      fr: "Dans quel chapitre du manga original Son Goku s'éveille-t-il pour la toute première fois en Super Saiyan ?",
      en: "In which chapter of the original manga does Son Goku first awaken as a Super Saiyan?",
      ja: "原作漫画で孫悟空が初めて超サイヤ人に覚醒したのは第何話？",
    },
    choices: {
      fr: ["Chapitre 280", "Chapitre 305", "Chapitre 317", "Chapitre 342"],
      en: ["Chapter 280", "Chapter 305", "Chapter 317", "Chapter 342"],
      ja: ["其之二百八十", "其之三百五", "其之三百十七", "其之三百四十二"],
    },
    correctIndex: 2,
    explanation: {
      fr: "C'est dans le chapitre 317 (Tome 27), juste après la mort de Krilin sur la planète Namek face à Freezer.",
      en: "It happens in Chapter 317 (Volume 27), immediately after Krillin's death at Frieza's hands on Planet Namek.",
      ja: "ナメック星でフリーザにクリリンを殺された直後、原作27巻・其之三百十七で覚醒します。",
    },
    source: {
      fr: "Manga original, Tome 27 — Chapitre 317",
      en: "Original Manga, Vol. 27 — Chapter 317",
      ja: "原作単行本27巻・其之三百十七",
    },
    href: "/wiki/sagas",
  },
  {
    id: "bulma-dragon-radar",
    question: {
      fr: "Qui a fabriqué le tout premier Dragon Radar présenté dès le chapitre 1 du manga ?",
      en: "Who built the very first Dragon Radar introduced in Chapter 1 of the manga?",
      ja: "原作第1話で登場した最初のドラゴンレーダーを発明したのは誰？",
    },
    choices: {
      fr: ["Dr. Brief", "Bulma", "Pilaf", "Kamé Sennin"],
      en: ["Dr. Brief", "Bulma", "Emperor Pilaf", "Kame-Sennin"],
      ja: ["ブリーフ博士", "ブルマ", "ピラフ", "亀仙人"],
    },
    correctIndex: 1,
    explanation: {
      fr: "C'est Bulma elle-même qui a conçu le Dragon Radar pour détecter les faibles ondes électromagnétiques émises par les Dragon Balls.",
      en: "Bulma herself engineered the Dragon Radar to detect the faint electromagnetic waves emitted by the Dragon Balls.",
      ja: "ドラゴンボールが発する微弱な電波をキャッチするため、ブルマ自身が手作りで開発した発明品です。",
    },
    source: {
      fr: "Manga original, Tome 1 — Chapitre 1",
      en: "Original Manga, Vol. 1 — Chapter 1",
      ja: "原作単行本1巻・其之一",
    },
    href: "/wiki/items",
  },
  {
    id: "nozawa-audition-tape",
    question: {
      fr: "Comment Akira Toriyama a-t-il choisi Masako Nozawa pour incarner Son Goku dans l'anime ?",
      en: "How did Akira Toriyama choose Masako Nozawa to voice Son Goku in the anime?",
      ja: "鳥山明先生はアニメ版孫悟空の声優として野沢雅子さんをどのように選んだ？",
    },
    choices: {
      fr: [
        "Après 3 tours d'auditions",
        "Dès la première écoute de sa bande, sans hésiter",
        "Sur recommandation de Toei uniquement",
        "Par tirage au sort en studio",
      ],
      en: [
        "After 3 rounds of auditions",
        "Instantly on the first listen of her tape",
        "Solely on Toei's recommendation",
        "By studio lottery",
      ],
      ja: [
        "3回のオーディションを経て決定",
        "テープを聞いて一発で迷いなく決定",
        "東映の推薦のみで決定",
        "スタジオでの抽選で決定",
      ],
    },
    correctIndex: 1,
    explanation: {
      fr: "Masako Nozawa raconte que Toriyama lui a confié avoir décidé du premier coup, sans la moindre hésitation, dès l'écoute de sa bande.",
      en: "Masako Nozawa recalls Toriyama telling her he decided instantly on the first listen, without any hesitation.",
      ja: "「テープを聞いて一発で決めたんです。迷いもなくこの人だって」と鳥山先生ご本人が語ったと野沢雅子さんが明かしています。",
    },
    source: {
      fr: "30th Anniversary Super History Book, p. 129",
      en: "30th Anniversary Super History Book, p. 129",
      ja: "30th Anniversary 超史集（129頁）",
    },
    href: "/wiki/interviews/30th-anniversary-nozawa-p129-visual",
  },
  {
    id: "cell-game-finisher",
    question: {
      fr: "Dans le manga original, qui porte le coup final qui désintègre Cell lors du Cell Game ?",
      en: "In the original manga, who delivers the final blow that destroys Cell at the Cell Games?",
      ja: "原作漫画のセルゲームで、セルにとどめを刺したのは誰？",
    },
    choices: {
      fr: ["Son Goku", "Vegeta", "Son Gohan", "Trunks du futur"],
      en: ["Son Goku", "Vegeta", "Son Gohan", "Future Trunks"],
      ja: ["孫悟空", "ベジータ", "孫悟飯", "未来トランクス"],
    },
    correctIndex: 2,
    explanation: {
      fr: "Son Gohan, soutenu par la voix de Son Goku depuis l'au-delà et aidé par la diversion décisive de Vegeta, pulvérise Cell avec un Kamehameha à une main.",
      en: "Son Gohan—guided by Goku's voice from the afterlife and aided by Vegeta's crucial distraction—obliterates Cell with a one-handed Kamehameha.",
      ja: "あの世からの悟空の励ましとベジータの援護を受け、孫悟飯が片手のかめはめ波でセルを完全に消し去ります。",
    },
    source: {
      fr: "Manga original, Tome 35 — Chapitre 416",
      en: "Original Manga, Vol. 35 — Chapter 416",
      ja: "原作単行本35巻・其之四百十六",
    },
    href: "/wiki/sagas",
  },
];

export function dailyQuizIndex(nowMs = Date.now()): number {
  const day = Math.floor(nowMs / 86_400_000);
  return ((day % HOME_DAILY_QUIZ.length) + HOME_DAILY_QUIZ.length) % HOME_DAILY_QUIZ.length;
}
