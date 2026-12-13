// SPDX-License-Identifier: Apache-2.0
/**
 * Curated daily quotes & rare facts for the homepage.
 * Every Japanese transcription is verified verbatim from the repository's archival
 * interview sheets (`apps/site/src/data/interviews/fiches/`) or primary databook scans.
 */
export type DailyQuoteKind = "interview" | "databook" | "behindTheScenes";

export interface DailyQuoteEntry {
  id: string;
  kind: DailyQuoteKind;
  kanji: string;
  speaker: string;
  role: { fr: string; en: string; ja: string };
  ja: string;
  translation: { fr: string; en: string };
  source: { fr: string; en: string; ja: string };
  href: string;
}

export const HOME_DAILY_QUOTES: readonly DailyQuoteEntry[] = [
  {
    id: "toriyama-humble-hero",
    kind: "interview",
    kanji: "強",
    speaker: "Akira Toriyama",
    role: {
      fr: "Auteur de Dragon Ball",
      en: "Creator of Dragon Ball",
      ja: "『ドラゴンボール』原作者",
    },
    ja: "最も基本にあるのは「なるべく強くなさそうな、地味そうな奴が強いほうが面白い」っていうのがあると思います。カンフー映画などでよくある、細いおじいちゃんが実は拳法の達人みたいなものが好きなんです。",
    translation: {
      fr: "Ce qui est au cœur de ma démarche, c'est l'idée qu'il est bien plus amusant qu'un personnage d'apparence modeste et peu impressionnante soit en réalité surpuissant. J'adore ce cliché des films de kung-fu où un vieil homme tout maigre se révèle être un maître d'arts martiaux.",
      en: "At the very core is the idea that it's much funnier when someone who looks modest and unimposing turns out to be super strong. I love that kung-fu movie trope where a skinny old man turns out to be a martial arts master.",
    },
    source: {
      fr: "30th Anniversary Super History Book, p. 88",
      en: "30th Anniversary Super History Book, p. 88",
      ja: "30th Anniversary 超史集（88頁）",
    },
    href: "/wiki/interviews/30th-anniversary-toriyama-interview-body",
  },
  {
    id: "nakazawa-yajirobe-hardest",
    kind: "behindTheScenes",
    kanji: "秘",
    speaker: "Hiroyuki Nakazawa",
    role: {
      fr: "Sculpteur de figurines officielles",
      en: "Official Dragon Ball figure sculptor",
      ja: "原型師",
    },
    ja: "鳥山先生は模型なども作られたりするし、立体把握ができている方なのでとても作りやすい。過去一番難しかったのはヤジロベー。初期のキャラクターは輪郭だけで構成されているので、ギザギザの髪型がどう生えているのか、想像が難しくて……！",
    translation: {
      fr: "Comme Maître Toriyama construit aussi des maquettes, il a un vrai sens des volumes et ses personnages sont très agréables à sculpter. Le plus difficile de toute ma carrière a été Yajirobe : les premiers personnages étant tracés tout en contours, il était très difficile d'imaginer comment sa coiffure en pointes poussait en volume… !",
      en: "Because Toriyama-sensei builds models himself, he has a great grasp of 3D form, making his characters easy to sculpt. The hardest one ever was Yajirobe: early characters were drawn mostly with outlines, so imagining how his spiky hair grew in 3D was tough!",
    },
    source: {
      fr: "30th Anniversary Super History Book, p. 197",
      en: "30th Anniversary Super History Book, p. 197",
      ja: "30th Anniversary 超史集（197頁）",
    },
    href: "/wiki/interviews/30th-anniversary-creator-interview-197",
  },
  {
    id: "hetappi-character-exaggeration",
    kind: "databook",
    kanji: "描",
    speaker: "Akira Toriyama",
    role: {
      fr: "Hetappi Manga Kenkyūjo",
      en: "Hetappi Manga Kenkyūjo",
      ja: "『鳥山明のヘタッピマンガ研究所』",
    },
    ja: "さて、ひとりひとりのキャラクターをもっとまんがの中で暴れやすいような人間に育てていきます。ふつうの人間ばっかのドラマじゃおもしろくないもんね。",
    translation: {
      fr: "Maintenant, faisons évoluer chaque personnage pour qu'il puisse encore mieux se déchaîner dans le manga. Une histoire remplie uniquement de gens ordinaires, ce n'est pas drôle, n'est-ce pas ?",
      en: "Now let's develop each character so they can run wild even more inside the manga. A drama filled only with ordinary people isn't fun at all, right?",
    },
    source: {
      fr: "Akira Toriyama Hetappi Manga Kenkyūjo, p. 96",
      en: "Akira Toriyama's Hetappi Manga Kenkyūjo, p. 96",
      ja: "鳥山明のヘタッピマンガ研究所（96頁）",
    },
    href: "/wiki/databooks/92?page=96",
  },
  {
    id: "nozawa-instant-casting",
    kind: "interview",
    kanji: "声",
    speaker: "Masako Nozawa",
    role: {
      fr: "Voix japonaise de Son Goku",
      en: "Japanese voice of Son Goku",
      ja: "孫悟空役 声優",
    },
    ja: "「テープを聞いて一発で決めたんです。迷いもなくこの人だって」と、鳥山先生がおっしゃって……。私、それを聞いた時ほんとうに嬉しかったんです。",
    translation: {
      fr: "« J'ai écouté la bande d'audition et j'ai décidé du premier coup, sans la moindre hésitation : c'est elle ! », m'a confié Maître Toriyama… Quand j'ai entendu ça, j'ai été vraiment comblée de bonheur.",
      en: '"I listened to the audition tape and decided immediately, without any hesitation: she\'s the one," Toriyama-sensei told me… Hearing that made me truly overjoyed.',
    },
    source: {
      fr: "30th Anniversary Super History Book, p. 129",
      en: "30th Anniversary Super History Book, p. 129",
      ja: "30th Anniversary 超史集（129頁）",
    },
    href: "/wiki/interviews/30th-anniversary-nozawa-p129-visual",
  },
  {
    id: "takeda-ending-in-five-chapters",
    kind: "behindTheScenes",
    kanji: "驚",
    speaker: "Fuyuto Takeda",
    role: {
      fr: "3e éditeur responsable de Dragon Ball",
      en: "3rd Dragon Ball manga editor",
      ja: "『ドラゴンボール』3代目担当編集",
    },
    ja: "挨拶した時にいきなり「それは申し訳ないことしましたね」っておっしゃって。「えっ!? どういうことですか？」って聞いたら「今のシリーズが終わったら『DB』終わりにしようと思っているんです」って。",
    translation: {
      fr: "À peine les présentations faites, Toriyama m'a dit tout de go : « Je suis vraiment désolé pour vous. » Quand j'ai demandé pourquoi, il m'a répondu : « Je compte terminer Dragon Ball dès que l'arc en cours sera fini. »",
      en: 'Right as we introduced ourselves, he suddenly said, "I\'m terribly sorry about this." When I asked what he meant, he replied, "I\'m planning to end Dragon Ball once the current arc finishes."',
    },
    source: {
      fr: "30th Anniversary Super History Book, p. 70",
      en: "30th Anniversary Super History Book, p. 70",
      ja: "30th Anniversary 超史集（70頁）",
    },
    href: "/wiki/interviews/30th-anniversary-takeda-editor-interview-3-70-71",
  },
  {
    id: "torishima-goku-appeal",
    kind: "interview",
    kanji: "魂",
    speaker: "Kazuhiko Torishima",
    role: {
      fr: "1er éditeur responsable de Dragon Ball",
      en: "1st Dragon Ball manga editor",
      ja: "『ドラゴンボール』初代担当編集",
    },
    ja: "「DB」最大の魅力は「誰にでもわかりやすい」ところ。主人公の悟空は、小学校高学年から中学生くらいの男の子が好きなもの、なりたいものを突きつめて生まれたキャラクターです。",
    translation: {
      fr: "Le plus grand charme de Dragon Ball, c'est qu'il est limpide pour tout le monde. Son Goku est né en poussant à l'extrême tout ce que les garçons de fin de primaire et de collège aiment et rêvent de devenir.",
      en: "Dragon Ball's greatest appeal is that anyone can grasp it instantly. Goku was born by distilling everything upper-elementary and middle-school boys love and aspire to become.",
    },
    source: {
      fr: "30th Anniversary Super History Book, p. 38",
      en: "30th Anniversary Super History Book, p. 38",
      ja: "30th Anniversary 超史集（38頁）",
    },
    href: "/wiki/interviews/30th-anniversary-torishima-editor-interview-1-38-40",
  },
  {
    id: "kido-goku-smile-under-tension",
    kind: "behindTheScenes",
    kanji: "笑",
    speaker: "Atsushi Kido",
    role: {
      fr: "Producteur Toei Animation",
      en: "Toei Animation producer",
      ja: "東映アニメーション プロデューサー",
    },
    ja: "私が常に考える「DB」らしさとは「緊張感」です。どんな土壇場の状態でも、悟空は笑いますよね。その笑顔は緊張感があって初めて引き立つものではないか、と。",
    translation: {
      fr: "Pour moi, l'essence de Dragon Ball, c'est la tension. Même dans la situation la plus désespérée, Goku sourit. Et ce sourire ne brille vraiment que grâce à cette tension extrême.",
      en: "To me, what defines Dragon Ball is tension. Even at the absolute brink, Goku smiles—and that smile only truly shines because of the tension surrounding it.",
    },
    source: {
      fr: "30th Anniversary Super History Book, p. 148",
      en: "30th Anniversary Super History Book, p. 148",
      ja: "30th Anniversary 超史集（148頁）",
    },
    href: "/wiki/interviews/30th-anniversary-kido-148-149",
  },
  {
    id: "nakatsuru-raised-by-db",
    kind: "interview",
    kanji: "画",
    speaker: "Katsuyoshi Nakatsuru",
    role: {
      fr: "Animateur clé & character designer",
      en: "Key animator & character designer",
      ja: "アニメーター・キャラクターデザイナー",
    },
    ja: "新人原画マンだった20数年前に、初めてレギュラーとしてテレビシリーズに関わったのが「ドラゴンボール」でした。僕はこの作品で育ててもらいました。",
    translation: {
      fr: "Il y a plus de vingt ans, alors que j'étais tout jeune animateur clé, Dragon Ball a été la toute première série télévisée sur laquelle j'ai travaillé régulièrement. C'est cette œuvre qui m'a formé.",
      en: "Over twenty years ago, when I was a rookie key animator, Dragon Ball was the very first TV series I worked on regularly. This series is what raised me as an artist.",
    },
    source: {
      fr: "30th Anniversary Super History Book, p. 141",
      en: "30th Anniversary Super History Book, p. 141",
      ja: "30th Anniversary 超史集（141頁）",
    },
    href: "/wiki/interviews/30th-anniversary-nakatsuru-141",
  },
];

/** Deterministic daily index (rotates every UTC day). */
export function dailyQuoteIndex(nowMs = Date.now()): number {
  const day = Math.floor(nowMs / 86_400_000);
  return ((day % HOME_DAILY_QUOTES.length) + HOME_DAILY_QUOTES.length) % HOME_DAILY_QUOTES.length;
}
