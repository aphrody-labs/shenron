// SPDX-License-Identifier: Apache-2.0
/**
 * Curated primary-source dossiers (official databooks, anime transcriptions,
 * and original manga) + pure databook plate excerpt extractor for
 * `/wiki/techniques/[slug]`.
 *
 * Pure & client-safe: no database or `server-only` imports.
 */

import { EXTENDED_TECHNIQUE_PROFILES } from "./technique-citations-extended";
import { DBS_AND_MOVIE_TECHNIQUE_PROFILES } from "./technique-citations-dbs-movies";

export type TechniqueCitationTier = "databook" | "anime" | "canon" | "supervised";

/** Official Super Exciting Guide (Character Volume, pp. 74–87) technique taxonomy. */
export type SegCategoryKey =
  | "ki-basic"
  | "ki-kiai"
  | "ki-morph"
  | "ki-guided"
  | "ki-focused"
  | "ki-accumulate"
  | "ki-support"
  | "ki-movement"
  | "martial-combo"
  | "special";

export const SEG_CATEGORY_LABELS: Record<SegCategoryKey, string> = {
  "ki-basic": "Ki · Type basique (基本型)",
  "ki-kiai": "Ki · Type kiai (気合い型)",
  "ki-morph": "Ki · Type métamorphose (変化型)",
  "ki-guided": "Ki · Type guidé (誘導型)",
  "ki-focused": "Ki · Type concentré (集中型)",
  "ki-accumulate": "Ki · Type accumulation (集積型)",
  "ki-support": "Ki · Soutien offensif (攻撃サポート型)",
  "ki-movement": "Ki · Déplacement (移動型)",
  "martial-combo": "Arts martiaux · Enchaînement (複合型)",
  special: "Technique spéciale (特殊)",
};

export interface TechniqueEvolutionStep {
  era: string;
  title: string;
  detail: string;
  sourceLabel: string;
  /** Mirrors the Daizenshuu 7 `☆` convention for anime/movie-original milestones. */
  animeOnly?: boolean;
}

export interface TechniqueCounterItem {
  counterName: string;
  howItWorks: string;
  sourceLabel: string;
  sourceHref?: string;
}

export interface TechniqueVariantGuideQuote {
  key: string;
  variantName: string;
  variantNameJa: string;
  quoteJa: string;
  translationFr: string;
  sourceLabel: string;
  sourceHref?: string;
  /** Marks anime/movie/GT-original variants (`☆` in Daizenshuu 7 / Chōzenshū 4). */
  animeOnly?: boolean;
}

export interface TechniqueCitationItem {
  key: string;
  title: string;
  tier: TechniqueCitationTier;
  /** Original Japanese text (databook entry, manga dialogue, or anime script). */
  quoteJa: string;
  /** Modified Hepburn romanisation. */
  romaji?: string;
  /** Faithful French translation & editorial context. */
  translationFr: string;
  /** Speaker or narrator context (especially for anime transcriptions). */
  speaker?: string;
  /** Marks anime/movie-only elements using the Daizenshuu 7 `☆` convention. */
  animeOnly?: boolean;
  /** Precise bibliographic reference (databook + page, episode, or manga chapter). */
  sourceLabel: string;
  /** Internal dragonballfr.com link when available. */
  sourceHref?: string;
}

export interface TechniqueDossierProfile {
  /** Primary canonical slug(s) matching `bot.db_techniques.slug`. */
  slugs: readonly string[];
  /** Exact `bot.db_techniques.id` values when known. */
  ids?: readonly number[];
  /** Japanese headwords used to match even if a slug differs. */
  jaHeadwords: readonly string[];
  /** Additional search needles for dynamic databook/episode lookup. */
  searchTerms: readonly string[];
  /** Martial school or lineage (e.g. « École Tortue (Kame-sen-ryū) »). */
  school?: string;
  /** Official Super Exciting Guide classification label. */
  segClassification?: string;
  /** Normalized SEG category key for index faceting. */
  segCategory?: SegCategoryKey;
  /** Marks a movie/anime-original technique (`☆` in Daizenshuu 7 / Chōzenshū 4). */
  animeOnly?: boolean;
  /** Structured technical breakdown (shown alongside DB article/description). */
  mechanics: string;
  execution: string;
  strengthsAndLimits: string;
  notableVariants?: readonly string[];
  /** Chronological milestones of the technique across manga & anime. */
  evolutionTimeline?: readonly TechniqueEvolutionStep[];
  /** Documented counters, parries, and weaknesses. */
  knownCounters?: readonly TechniqueCounterItem[];
  /** Exact verbatim databook guide quotes for every official variant of this technique. */
  variantGuideQuotes?: readonly TechniqueVariantGuideQuote[];
  /** Verified primary citations from databooks, anime transcriptions, and manga. */
  citations: readonly TechniqueCitationItem[];
}

export interface DatabookTechniqueExcerpt {
  key: string;
  databookId: number;
  databookTitle: string;
  databookCategory: string | null;
  pageNumber: number;
  verified: boolean;
  image: string | null;
  heading: string | null;
  quoteJa: string;
  translationFr: string | null;
  href: string;
  isDictionary: boolean;
}

export interface TechniqueVariantUse {
  id: number;
  characterId: number;
  characterName: string;
  characterSlug: string;
  variantLabel: string;
  variantSlug: string;
  sagaName: string | null;
  sourceType: string;
  sourceLabel: string;
  sourceUrl: string | null;
  note: string | null;
}

export interface TechniqueAnimeMention {
  episodeId: number;
  series: string;
  numberInSeries: number | null;
  title: string;
  excerpt: string;
  href: string;
}

export interface RelatedTechniqueLink {
  id: number;
  slug: string;
  name: string;
  nameJa: string | null;
  type: string | null;
  relation: "family" | "creator";
}

/** Priority technique-dictionary databooks (Daizenshuu 7, Chōzenshū 4, Super Exciting Guide). */
export const TECHNIQUE_DICTIONARY_BOOK_IDS = new Set([4, 19, 6]);

export const CORE_TECHNIQUE_DOSSIER_PROFILES: readonly TechniqueDossierProfile[] = [
  {
    slugs: ["kamehameha", "kame-hame-ha"],
    ids: [114],
    jaHeadwords: ["かめはめ波"],
    searchTerms: ["かめはめ波", "Kamehameha", "Kaméhaméha"],
    school: "École Tortue (Kame-sen-ryū · 亀仙流)",
    segClassification: "Technique de ki — Type basique (気功技 1 基本型)",
    segCategory: "ki-basic",
    mechanics:
      "Technique emblématique mise au point par Tortue Géniale après cinquante ans d'entraînement. Elle consiste à rassembler le ki réparti dans tout le corps — du sommet du crâne jusqu'aux orteils — en un seul point au creux des mains pour l'amplifier avant de le libérer en vague énergétique. Sa puissance dépend directement du niveau de ki de l'utilisateur et de sa maîtrise du contrôle énergétique.",
    execution:
      "Les deux mains sont ramenées en coupe sur le côté (hanche ou flanc) pendant la phase de concentration (« Ka… me… ha… me… »), puis projetées d'un bloc vers l'avant paumes ouvertes (« Ha !! »). Les praticiens expérimentés peuvent en doser la puissance, en courber la trajectoire (Kamehameha guidé), le lancer avec les pieds ou le combiner à la Téléportation.",
    strengthsAndLimits:
      "Extrêmement polyvalente et adaptable à tous les niveaux de puissance, elle peut être assimilée par quiconque maîtrise son ki (Son Goku l'exécute au premier regard, Tenshinhan l'imite instantanément). Ses formes chargées au maximum demandent toutefois un temps de concentration qui peut exposer l'utilisateur sans feinte ou couverture.",
    notableVariants: [
      "Super Kamehameha (超かめはめ波)",
      "Kamehameha avec Téléportation (瞬間移動かめはめ波)",
      "Kamehameha avec les pieds (足からかめはめ波)",
      "Kamehameha guidé (曲がるかめはめ波)",
      "Contre-Kamehameha (かめはめ波返し)",
      "Kamehameha feinté (フェイントかめはめ波)",
      "Kamehameha x10 (10倍かめはめ波)",
      "Kamehameha Père-Fils (親子かめはめ波)",
    ],
    evolutionTimeline: [
      {
        era: "Dragon Ball · Tome 2 (ch. 14–15)",
        title: "Première démonstration & copie instantanée",
        detail:
          "Tortue Géniale éteint le Mont Frypan après 50 ans de mise au point ; Son Goku la reproduit du premier coup en détruisant la voiture de Yamcha.",
        sourceLabel: "Manga ch. 14–15 · DB ép. 8",
      },
      {
        era: "23e Tenkaichi Budokai (ch. 185–188)",
        title: "Super Kamehameha & propulsion par les pieds",
        detail:
          "Goku perfectionne la charge au Sanctuaire céleste (Super Kamehameha) et invente le tir depuis les pieds pour garder les mains libres contre Piccolo.",
        sourceLabel: "Daizenshuu 7, p. 127 · Chōzenshū 4, p. 142",
      },
      {
        era: "Saga Saiyan (ch. 231)",
        title: "Duel contre le Canon Garric (Kaiō-ken ×4)",
        detail:
          "Combiné au Kaiō-ken ×4, le Kamehameha repousse le Canon Garric de Vegeta qui menaçait de pulvériser la Terre.",
        sourceLabel: "Manga ch. 231 · DBZ ép. 31",
      },
      {
        era: "Cell Games (ch. 401 & ch. 416)",
        title: "Téléportation Kamehameha & Kamehameha Père-Fils",
        detail:
          "Goku pulvérise le haut du corps de Cell à bout portant par Téléportation, puis Gohan SSJ2 anéantit Cell Parfait d'un Kamehameha à une main soutenu par son père.",
        sourceLabel: "Daizenshuu 7, p. 127 · DBZ ép. 191",
      },
    ],
    knownCounters: [
      {
        counterName: "Contre-Kamehameha (かめはめ波返し)",
        howItWorks:
          "Opposer directement un second Kamehameha de puissance égale ou supérieure pour annuler le rayon adverse (Goku face à Jackie Chun au 21e Tenkaichi Budokai).",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 127",
        sourceHref: "/wiki/databooks/4#planche-127",
      },
      {
        counterName: "Peau caoutchouteuse / Renvoi d'attaque (攻撃跳ね返し)",
        howItWorks:
          "La peau élastique de Boing (Muscle Tower) absorbe et renvoie intact un Kamehameha standard de Goku enfant.",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 136",
        sourceHref: "/wiki/databooks/4#planche-136",
      },
      {
        counterName: "Absorption énergétique (C-19 / C-20 / Yakon)",
        howItWorks:
          "Les capteurs palmaires des cyborgs absorbent directement l'énergie projetée, rendant les vagues de ki contre-productives.",
        sourceLabel: "Manga Tome 29 · DBZ ép. 127–129",
      },
    ],
    variantGuideQuotes: [
      {
        key: "var-kame-feet",
        variantName: "Kamehameha depuis les pieds",
        variantNameJa: "足からかめはめ波",
        quoteJa:
          "ロケット噴射のように足から発し、相手に向かって突撃する。両手が自由になるので多彩な攻撃を繰り出せる。",
        translationFr:
          "« Projeté depuis les pieds à la manière d'un réacteur pour charger l'adversaire, laissant les deux mains libres pour enchaîner les attaques. » (1re app. : chap. 188, Son Goku)",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 127",
        sourceHref: "/wiki/databooks/4#planche-127",
      },
      {
        key: "var-kame-counter",
        variantName: "Contre-Kamehameha",
        variantNameJa: "かめはめ波返し",
        quoteJa:
          "かめはめ波をかめはめ波でかき消してしまう技。ジャッキー・チュンのかめはめ波に対してぶつけて放った。",
        translationFr:
          "« Technique annulant un Kamehameha adverse en lui opposant son propre Kamehameha, utilisée contre celui de Jackie Chun. » (1re app. : chap. 47, Son Goku)",
        sourceLabel: "Daizenshuu 7, p. 127 · Chōzenshū 4, p. 142",
        sourceHref: "/wiki/databooks/4#planche-127",
      },
      {
        key: "var-kame-bending",
        variantName: "Kamehameha guidé",
        variantNameJa: "曲がるかめはめ波",
        quoteJa:
          "かめはめ波を放ち、手の上に残った気功の尾を使って操る技。ピッコロ大魔王に悟空が使った。",
        translationFr:
          "« Après avoir tiré le Kamehameha, Son Goku le dirige à l'aide de la traînée de ki restée sur ses mains. Utilisé contre le Roi démon Piccolo. » (1re app. : chap. 157)",
        sourceLabel: "Daizenshuu 7, p. 128 · Chōzenshū 4, p. 142",
        sourceHref: "/wiki/databooks/4#planche-128",
      },
      {
        key: "var-kame-continuous",
        variantName: "Kamehameha en rafale",
        variantNameJa: "連続かめはめ波",
        quoteJa:
          "かめはめ波を連続放出する技。厳しい修行を積んだ者にしか出せない。ナメック星に行く宇宙船で、自分の戦闘値を上げるために使う。",
        translationFr:
          "« Enchaînement de Kamehameha réservé à ceux qui ont suivi un entraînement rigoureux. Utilisé dans le vaisseau en route vers Namek pour accroître sa puissance. » (1re app. : chap. 270)",
        sourceLabel: "Daizenshuu 7, p. 128 · Chōzenshū 4, p. 143",
        sourceHref: "/wiki/databooks/4#planche-128",
      },
      {
        key: "var-kame-feint",
        variantName: "Kamehameha feinté",
        variantNameJa: "フェイントかめはめ波",
        quoteJa:
          "フリーザをだますために使用。海中でかめはめ波を2発用意し、上空に飛ばす。そちらに気を取られているスキに直接攻撃した。",
        translationFr:
          "« Utilisé pour tromper Freezer : sous l'eau, il prépare deux Kamehameha qu'il envoie vers le ciel, profitant que l'attention de Freezer soit détournée pour attaquer directement. » (1re app. : chap. 309)",
        sourceLabel: "Daizenshuu 7, p. 127 · Chōzenshū 4, p. 142",
        sourceHref: "/wiki/databooks/19#planche-142",
      },
      {
        key: "var-kame-instant",
        variantName: "Kamehameha avec Téléportation",
        variantNameJa: "瞬間移動かめはめ波",
        quoteJa:
          "瞬間移動で相手の前に突然現れ、よける暇を与えず、かめはめ波を放つ攻撃。この技でセルの上半身は消し飛んでしまった。",
        translationFr:
          "« Apparaît soudainement devant l'adversaire par Téléportation pour tirer un Kamehameha à bout portant sans lui laisser le temps d'esquiver ; le haut du corps de Cell fut ainsi pulvérisé. » (1re app. : chap. 401)",
        sourceLabel: "Daizenshuu 7, p. 127 · Chōzenshū 4, p. 142 · SEG, p. 82",
        sourceHref: "/wiki/databooks/19#planche-142",
      },
      {
        key: "var-kame-super",
        variantName: "Super Kamehameha",
        variantNameJa: "超かめはめ波",
        quoteJa:
          "天界での神様との修行によりパワーアップした、かめはめ波。ピッコロの強力な魔光線を跳ね返すほどの力をもつ。",
        translationFr:
          "« Kamehameha renforcé par l'entraînement auprès de Dieu au Sanctuaire céleste, assez puissant pour repousser le redoutable rayon démoniaque de Piccolo. » (1re app. : chap. 185)",
        sourceLabel: "Daizenshuu 7, p. 127 · Chōzenshū 4, p. 142",
        sourceHref: "/wiki/databooks/19#planche-142",
      },
      {
        key: "var-kame-x10",
        variantName: "Kamehameha x10 ☆",
        variantNameJa: "10倍かめはめ波☆",
        quoteJa: "かめはめ波 派生技。超サイヤ人4の悟空が『DBGT』で放つ強化版かめはめ波。",
        translationFr:
          "« Technique dérivée du Kamehameha exécutée par Son Goku Super Saiyan 4 dans *Dragon Ball GT*. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 142",
        sourceHref: "/wiki/databooks/19#planche-142",
        animeOnly: true,
      },
      {
        key: "var-kame-final",
        variantName: "Final Kamehameha (DBS)",
        variantNameJa: "ファイナルかめはめ波",
        quoteJa: "ファイナルかめはめ波ーーーっ！！",
        translationFr:
          "« Final Kamehameha !! » — Fusion du Final Flash de Vegeta et du Kamehameha de Son Goku, exécutée par Vegetto Super Saiyan Blue contre Zamasu Fusionné (DBS ép. 66 / Manga DBS ch. 23). Sa consommation de ki divin accélère brutalement la fin de la fusion Potalas.",
        sourceLabel: "Dragon Ball Super, ép. 66 · Manga DBS, chap. 23",
        sourceHref: "/wiki/episodes",
      },
    ],
    citations: [
      {
        key: "kame-d7-127",
        title: "Notice officielle — Daizenshuu 7 (技事典)",
        tier: "databook",
        quoteJa:
          "亀仙人が編み出した気功技。気を一か所に凝縮させて放つ技である。術の使用者の気の強さにより威力が変化し、熟達すれば威力のコントロールも可能になる。このことから、気のコントロールさえできれば、かめはめ波を使用できるとも言える。",
        romaji:
          "Kame Sennin ga amidashita kikō-waza. Ki o ikkasho ni gyōshuku sasete hanatsu waza de aru. Jutsu no shiyōsha no ki no tsuyosa ni yori iryoku ga henka shi, jukutatsu sureba iryoku no kontorōru mo kanō ni naru.",
        translationFr:
          "« Technique de ki mise au point par Tortue Géniale consistant à concentrer son ki en un point avant de le projeter. Sa puissance dépend du niveau de ki de l'utilisateur et peut être dosée avec l'expérience. De ce fait, toute personne sachant contrôler son ki peut exécuter le Kamehameha. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 127",
        sourceHref: "/wiki/databooks/4#planche-127",
      },
      {
        key: "kame-seg-74",
        title: "Mécanique du ki — Super Exciting Guide (Type basique)",
        tier: "databook",
        quoteJa:
          "頭のてっぺんからつま先まで、体中の気を手元に集めて、技の威力をアップ。使用者は気の制御に熟達することが必要だ。持っている気の大きさも大切だが、気を自在に操るテクニックが必要なのだ。",
        romaji:
          "Atama no teppen kara tsumasaki made, karadajū no ki o temoto ni atsumete, waza no iryoku o appu. Shiyōsha no ki no seigyo ni jukutatsu suru koto ga hitsuyō da.",
        translationFr:
          "« Du sommet du crâne jusqu'au bout des orteils, on rassemble tout le ki du corps dans ses mains pour accroître la puissance de la technique. L'utilisateur doit maîtriser parfaitement le contrôle du ki : la quantité de ki compte, mais la technique permettant de le manipuler à volonté est indispensable. »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 74",
        sourceHref: "/wiki/databooks/6#planche-74",
      },
      {
        key: "kame-anime-db8",
        title: "Explication de Tortue Géniale au Mont Frypan",
        tier: "anime",
        speaker: "Tortue Géniale — Dragon Ball, épisode 8",
        quoteJa:
          "かめはめ波とは、体の中のエネルギーをすべて一点に凝縮させて一気に放出する技じゃ！わしがこの技を編み出すのに50年かかったんじゃぞ！",
        romaji:
          "Kamehameha to wa, karada no naka no enerugī o subete itten ni gyōshuku sasete ikki ni hōshutsu suru waza ja! Washi ga kono waza o amidasu no ni gojū-nen kakattan ja zo!",
        translationFr:
          "« Le Kamehameha est une technique qui consiste à condenser toute l'énergie du corps en un seul point pour la libérer d'un seul coup ! Il m'a fallu cinquante ans pour mettre au point cette technique ! » — Explication donnée avant d'éteindre les flammes du Mont Frypan (et de raser le château de Gyūmaō).",
        sourceLabel: "Transcription Animé — Dragon Ball, ép. 8",
        sourceHref: "/wiki/episodes",
      },
      {
        key: "kame-anime-dbz191",
        title: "Kamehameha Père-Fils face à Cell Parfait",
        tier: "anime",
        speaker: "Son Goku à Son Gohan — Dragon Ball Z, épisode 191 / DB Kai, ép. 97",
        quoteJa:
          "悟飯！自分の力を信じるんだ！お前の力はまだ半分も出し切っちゃいねえ！全部出し切れ、悟飯！！",
        romaji:
          "Gohan! Jibun no chikara o shinjirun da! Omae no chikara wa mada hanbun mo dashikitcha inē! Zenbu dashikire, Gohan!!",
        translationFr:
          "« Gohan ! Crois en ta propre force ! Tu n'as même pas encore libéré la moitié de ton pouvoir ! Libère tout, Gohan !! » — Lors du duel de Kamehameha contre Cell Parfait, illustrant que la puissance du Kamehameha reflète intégralement la libération mentale et énergétique du pratiquant.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 191 · DB Kai, ép. 97",
        sourceHref: "/wiki/episodes",
      },
      {
        key: "kame-manga-ch14",
        title: "Première apparition au Mont Frypan",
        tier: "canon",
        quoteJa: "か…め…は…め…波――っ！！",
        romaji: "Ka… me… ha… me… Ha!!",
        translationFr:
          "Première exécution canonique de la technique par Tortue Géniale sous sa forme musclée maximale (MAX Power) pour éteindre l'incendie du Mont Frypan, suivie dès le chapitre 15 par la reproduction instantanée de Son Goku.",
        sourceLabel: "Manga Dragon Ball, Tome 2, chap. 14–15",
        sourceHref: "/wiki/manga",
      },
    ],
  },
  {
    slugs: ["super-kamehameha"],
    ids: [115],
    jaHeadwords: ["超かめはめ波"],
    searchTerms: ["超かめはめ波", "Super Kamehameha"],
    school: "École Tortue (Kame-sen-ryū) — Perfectionnement au Sanctuaire céleste",
    segClassification: "Technique dérivée du Kamehameha (かめはめ波 派生技)",
    mechanics:
      "Version considérablement renforcée du Kamehameha développée par Son Goku durant ses trois années d'entraînement auprès de Kami-sama et Mr. Popo au Sanctuaire céleste. La concentration du ki est portée à un seuil suffisant pour repousser les vagues démoniaques majeures de Piccolo.",
    execution:
      "Position classique du Kamehameha avec une phase de charge plus intense et une compression nettement supérieure du flux énergétique, produisant un faisceau plus large et plus rapide à l'impact.",
    strengthsAndLimits:
      "Capable d'annuler et de renverser la puissance du Bakurikimaha / rayon démoniaque de Piccolo au 23e Tenkaichi Budokai, mais consomme beaucoup plus de ki qu'un Kamehameha standard.",
    citations: [
      {
        key: "skame-c4-142",
        title: "Notice officielle — Chōzenshū 4 (技事典)",
        tier: "databook",
        quoteJa:
          "神様との修業によりパワーアップした、かめはめ波。ピッコロの強力な魔光線を跳ね返すほどの力を持つ。",
        romaji:
          "Kami-sama to no shugyō ni yori pawā appu shita, Kamehameha. Pikkoro no kyōryoku na makōsen o hanekaesu hodo no chikara o motsu.",
        translationFr:
          "« Kamehameha renforcé grâce à l'entraînement auprès de Dieu au Sanctuaire céleste. Il possède assez de puissance pour repousser le puissant rayon démoniaque de Piccolo. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 142 · Daizenshuu 7, p. 127",
        sourceHref: "/wiki/databooks/19#planche-142",
      },
      {
        key: "skame-anime-db144",
        title: "Dévoilement en finale du 23e Tenkaichi Budokai",
        tier: "anime",
        speaker: "Son Goku — Dragon Ball, épisode 144",
        quoteJa: "いくぞピッコロ！これがオラの超かめはめ波だ――っ！！",
        romaji: "Ikuzo Pikkoro! Kore ga ora no Chō Kamehameha da!!",
        translationFr:
          "« En garde Piccolo ! Voici mon Super Kamehameha !! » — Son Goku révèle la forme perfectionnée de son attaque phare au 23e Tenkaichi Budokai, contrant de front l'assaut de Piccolo.",
        sourceLabel: "Transcription Animé — Dragon Ball, ép. 144",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["genkidama", "genki-dama"],
    ids: [128],
    jaHeadwords: ["元気玉"],
    searchTerms: ["元気玉", "Genkidama", "Genki Dama"],
    school: "Enseignement divin de Kaïō du Nord (北の界王)",
    segClassification: "Technique de ki — Type accumulation (気功技 6 集積型)",
    segCategory: "ki-accumulate",
    mechanics:
      "Technique suprême enseignée à Son Goku par Kaïō du Nord. Contrairement aux attaques puisant dans le ki propre de l'utilisateur, le Genkidama collecte une petite part de l'énergie vitale (genki) des plantes, animaux, humains, objets, planètes et astres environnants pour la concentrer en une sphère lumineuse au-dessus du lanceur.",
    execution:
      "L'utilisateur lève les bras vers le ciel (ou rassemble le genki dans ses mains pour les versions réduites), sollicite le partage d'énergie des êtres vivants et de la nature, puis lance la sphère en ciblant le ki maléfique de son adversaire.",
    strengthsAndLimits:
      "Sa puissance croît sans limite théorique avec la quantité de genki collectée (jusqu'à pouvoir détruire une planète entière) et la sphère n'affecte que les êtres au ki maléfique — un être au cœur pur comme Son Gohan peut la renvoyer. Son point faible majeur est la longue exposition sans défense durant la collecte et l'exigence d'un cœur pur pour manier cette énergie.",
    notableVariants: [
      "Genkidama de la Terre (contre Vegeta)",
      "Grand Genkidama de Namek et des planètes voisines (contre Freezer)",
      "Super Genkidama (超元気玉, contre Majin Boo Pur)",
      "Épée de l'Espoir / Genkidama Sword (希望の剣, Trunks du Futur — DBS ép. 66)",
      "Genkidama de l'Univers 7 (Tournoi du Pouvoir — DBS ép. 109–110)",
    ],
    evolutionTimeline: [
      {
        era: "Planète de Kaïō (ch. 212)",
        title: "Apprentissage initial sur la planète de Kaïō",
        detail:
          "Son Goku forme une petite sphère qui pulvérise une brique géante lancée à pleine vitesse ; Kaïō l'avertit qu'elle pourrait détruire une planète.",
        sourceLabel: "Daizenshuu 7, p. 135 · DBZ ép. 20",
      },
      {
        era: "Saga Saiyan (ch. 236–239)",
        title: "Genkidama terrestre transmis à Krilin",
        detail:
          "Goku transfère le reste d'énergie concentrée à Krilin ; déviée par Gohan au cœur pur, la sphère blesse gravement Vegeta.",
        sourceLabel: "SEG p. 80 · DBZ ép. 34",
      },
      {
        era: "Saga Namek (ch. 315–316)",
        title: "Grand Genkidama de Namek et des planètes voisines",
        detail:
          "Piccolo gagne du temps pendant que Goku collecte le genki des astres proches ; Freezer survit de justesse à l'impact.",
        sourceLabel: "Manga ch. 315–316 · DBZ ép. 94",
      },
      {
        era: "Saga Boo (ch. 514–517)",
        title: "Super Genkidama de l'humanité entière",
        detail:
          "Grâce à Vegeta et Mr. Satan, tous les Terriens lèvent les mains pour fournir l'énergie qui désintègre Majin Boo Pur.",
        sourceLabel: "Daizenshuu 7, p. 136 · DBZ ép. 286",
      },
      {
        era: "Dragon Ball Super — Arc Trunks du Futur (ép. 66)",
        title: "Épée de l'Espoir (Genkidama Sword) de Trunks du Futur",
        detail:
          "Trunks rassemble inconsciemment le genki des survivants de la Terre, de Goku et de Vegeta autour de son épée brisée pour trancher le corps de Zamasu Fusionné.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 66",
      },
      {
        era: "Dragon Ball Super — Tournoi du Pouvoir (ép. 109–110)",
        title: "Genkidama de l'Univers 7 contre Jiren",
        detail:
          "Goku rassemble le ki des combattants de l'Univers 7 ; repoussé par Jiren, l'implosion du Genkidama déclenche l'éveil de l'Ultra Instinct Signe.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 109–110",
      },
    ],
    variantGuideQuotes: [
      {
        key: "var-genki-hopesword",
        variantName: "Épée de l'Espoir (Genkidama Sword)",
        variantNameJa: "希望の剣",
        quoteJa: "みんなの力が… オレの剣に集まってくる！！",
        translationFr:
          "« La force de tout le monde… se rassemble dans mon épée !! » — Variante du Genkidama condensée inconsciemment par Trunks du Futur dans la garde de son épée brisée pour trancher Zamasu Fusionné.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 66",
        sourceHref: "/wiki/episodes",
      },
    ],
    knownCounters: [
      {
        counterName: "Renvoi par un cœur pur",
        howItWorks:
          "Toute personne dépourvue de ki maléfique (comme Son Gohan face à Vegeta) peut dévier ou renvoyer le Genkidama sans subir de dégâts.",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 80",
        sourceHref: "/wiki/databooks/6#planche-80",
      },
      {
        counterName: "Interruption durant la phase de collecte",
        howItWorks:
          "L'utilisateur reste totalement vulnérable bras levés jusqu'au lancement ; sans diversion d'un allié, un ennemi rapide peut rompre la concentration.",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 135",
        sourceHref: "/wiki/databooks/4#planche-135",
      },
    ],
    citations: [
      {
        key: "genki-d7-135",
        title: "Notice officielle — Daizenshuu 7 (技事典)",
        tier: "databook",
        quoteJa:
          "元気玉とは、草や木、人間や動物、物や大気などのもつエネルギーを集合して放つ技。界王星で集まった元気玉でさえ、超スピードの大レンガを打ち砕くだけの破壊力をもっていた。これがもし地球であったら、地球の大きさプラス太陽からのエネルギーを味方にできることを考えても、星ひとつ破壊するだけの威力をもつことは確実である。ただ、発射するまで無防備になるところが難点である。",
        romaji:
          "Genkidama to wa, kusa ya ki, ningen ya dōbutsu, mono ya taiki nado no motsu enerugī o shūgō shite hanatsu waza… Tada, hassha suru made mubōbi ni naru tokoro ga nanten de aru.",
        translationFr:
          "« Le Genkidama rassemble l'énergie des plantes, arbres, humains, animaux, objets et de l'atmosphère pour la projeter. Même formé sur la planète de Kaïō, il pulvérisait déjà une énorme brique lancée à grande vitesse ; sur Terre, avec l'énergie de la planète et du soleil, il pourrait assurément détruire une planète entière. Son point faible est la vulnérabilité de l'utilisateur jusqu'au lancement. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 135",
        sourceHref: "/wiki/databooks/4#planche-135",
      },
      {
        key: "genki-seg-80",
        title: "Allié des cœurs purs, ennemi du mal — Super Exciting Guide",
        tier: "databook",
        quoteJa:
          "悪い心を持たない悟空だから、多くの存在から気をわけてもらえる。放たれた元気玉もやはり、悪意のない者の味方となるのだ。悪の気がない者は、飛んできた元気玉を、はね返すことができるのだ!!",
        romaji:
          "Warui kokoro o motanai Gokū dakara, ōku no sonzai kara ki o wakete moraeru. Hanatareta Genkidama mo yahari, akui no nai mono no mikata to naru no da.",
        translationFr:
          "« C'est parce que Son Goku n'a pas de mauvais cœur que tant d'êtres acceptent de partager leur ki avec lui. Une fois lancé, le Genkidama demeure l'allié de ceux qui sont dépourvus de malveillance : ceux qui n'ont pas de ki maléfique peuvent même le renvoyer !! »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 80",
        sourceHref: "/wiki/databooks/6#planche-80",
      },
      {
        key: "genki-anime-dbz20",
        title: "Mise en garde de Kaïō du Nord lors de l'entraînement",
        tier: "anime",
        speaker: "Kaïō du Nord — Dragon Ball Z, épisode 20 / DB Kai, ép. 9",
        quoteJa:
          "いいか悟空、元気玉は使い方を誤れば、この星どころか地球そのものを吹き飛ばしかねない恐ろしい技じゃ。必ず最後の切り札にせよ！",
        romaji:
          "Ii ka Gokū, Genkidama wa tsukaikata o ayamareba, kono hoshi dokoro ka Chikyū sono mono o fukitobashikanenai osoroshii waza ja. Kanarazu saigo no kirifuda ni seyo!",
        translationFr:
          "« Écoute-moi bien Goku : mal utilisé, le Genkidama est une technique terrifiante capable de faire exploser non seulement cette planète mais la Terre entière. Garde-le toujours comme ultime atout ! »",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 20 · DB Kai, ép. 9",
        sourceHref: "/wiki/episodes",
      },
      {
        key: "genki-anime-dbz34",
        title: "Renvoi du Genkidama par Son Gohan",
        tier: "anime",
        speaker: "Son Goku à Son Gohan — Dragon Ball Z, épisode 34 / DB Kai, ép. 15",
        quoteJa: "はね返せ悟飯！！お前に悪の心がなければ、元気玉ははね返せるんだ！！",
        romaji:
          "Hanekaese Gohan!! Omae ni aku no kokoro ga nakereba, Genkidama wa hanekaeserun da!!",
        translationFr:
          "« Renvoie-le, Gohan !! Si tu n'as pas le mal dans le cœur, tu peux renvoyer le Genkidama !! » — Preuve directe dans le combat contre Vegeta que la sphère ne blesse pas un être au cœur pur.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 34 · DB Kai, ép. 15",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["super-genkidama"],
    ids: [558],
    jaHeadwords: ["超元気玉"],
    searchTerms: ["超元気玉", "Super Genkidama"],
    school: "Enseignement divin de Kaïō du Nord — Plan de Vegeta (Saga Boo)",
    segClassification: "Technique dérivée du Genkidama (Type accumulation maximale)",
    mechanics:
      "Forme ultime du Genkidama créée sur le Kaiōshinkai contre Majin Boo Pur. Au lieu d'une contribution passive minime, tous les habitants de la Terre (ainsi que Namek et l'Autre Monde) lèvent volontairement les mains pour donner leur énergie jusqu'à la limite de leurs forces.",
    execution:
      "Sur une idée de Vegeta et grâce à l'appel décisif de Mr. Satan, l'humanité entière offre son genki à Son Goku. Une fois sa force restaurée par le vœu adressé à Porunga, Goku pousse la sphère en Super Saiyan pour désintégrer totalement Majin Boo.",
    strengthsAndLimits:
      "Sa puissance dépasse de loin celle d'un Genkidama ordinaire puisqu'elle mobilise la volonté active de milliards d'êtres vivants (incluant Gohan Ultime, Goten, Trunks et Piccolo). Sa formation reste impossible sans la coopération volontaire des Terriens et une protection rapprochée contre l'ennemi.",
    citations: [
      {
        key: "sgenki-d7-136",
        title: "Notice officielle — Daizenshuu 7 (技事典)",
        tier: "databook",
        quoteJa:
          "魔人ブウ（純粋）を倒すために地球人全員に呼びかけて、気を分けてもらい作った元気玉。人々の願いが込められている。【ア】魔人ブウを滅ぼした超元気玉。悟空は、集まった元気がそれぞれ誰のものなのかを、気の雰囲気から感じとった。",
        romaji:
          "Majin Bū (Junsui) o taosu tame ni chikyūjin zen'in ni yobikakete, ki o wakete morai tsukutta Genkidama. Hitobito no negai ga komerarete iru.",
        translationFr:
          "« Un Genkidama créé en appelant tous les Terriens à partager leur ki pour vaincre Majin Boo (Pur). Il renferme les espoirs de l'humanité. [Anime] Goku parvient même à reconnaître à qui appartient chaque énergie rassemblée grâce à l'aura de son ki. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 136 · Chōzenshū 4, p. 149",
        sourceHref: "/wiki/databooks/4#planche-136",
      },
      {
        key: "sgenki-anime-dbz286",
        title: "Final du Super Genkidama contre Majin Boo Pur",
        tier: "anime",
        speaker: "Son Goku — Dragon Ball Z, épisode 286 / DB Kai, ép. 158",
        quoteJa: "おめえはすげえよ… よくがんばったな… 今度はいいヤツに生まれ変われよ… またな！",
        romaji: "Omē wa sugē yo… Yoku ganbatta na… Kondo wa ii yatsu ni umarekaware yo… Mata na!",
        translationFr:
          "« Tu es incroyable… Tu t'es bien battu… La prochaine fois, réincarne-toi en quelqu'un de bien… À plus tard ! » — Derniers mots de Goku avant de pousser le Super Genkidama en Super Saiyan et d'effacer Kid Buu.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 286 · Manga Tome 42, chap. 516–517",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["kaioken", "kaio-ken"],
    ids: [118, 119, 120, 121, 122],
    jaHeadwords: ["界王拳"],
    searchTerms: ["界王拳", "Kaioken", "Kaiō-ken", "Kaio-ken"],
    school: "Enseignement divin de Kaïō du Nord (北の界王)",
    segClassification: "Technique de ki — Type soutien offensif (気功技 7 攻撃サポート型)",
    segCategory: "ki-support",
    mechanics:
      "Technique imaginée par Kaïō du Nord mais que seul Son Goku est parvenu à maîtriser. Elle amplifie instantanément le ki interne durant un battement de cœur pour multiplier simultanément force, vitesse, défense et puissance des vagues d'énergie (×2, ×3, ×4, ×10, ×20).",
    execution:
      "L'utilisateur contrôle et compresse son ki dans tout l'organisme avant de le libérer dans une aura cramoisie éclatante. Plus le corps est entraîné et résistant, plus le multiplicateur supportable augmente.",
    strengthsAndLimits:
      "Le Daizenshuu 7 précise que le corps impose une limite stricte : ×2 pour une puissance de base de 8 000, et ×10 à 3 millions. Dépasser sa limite (comme le ×3 / ×4 contre Vegeta ou le ×20 contre Freezer) expose le corps à un déchirement musculaire brutal voire à sa propre destruction.",
    notableVariants: [
      "Kaiō-ken ×2 / ×3 / ×4 (Saga Saiyan)",
      "Kaiō-ken ×10 / ×20 (Saga Namek)",
      "Kaiō-ken ×100 ☆ (Film DBZ n° 4 : La Menace de Namek / Lord Slug — Brochure officielle 1991)",
      "Super Kaiō-ken (Anime DBZ, Tournoi de l'Autre Monde)",
      "Super Saiyan Blue Kaiō-ken ×10 / ×20 (Anime Dragon Ball Super)",
    ],
    evolutionTimeline: [
      {
        era: "Saga Saiyan (ch. 226–231)",
        title: "Kaiō-ken ×2, ×3 et ×4 contre Nappa et Vegeta",
        detail:
          "Goku maîtrise d'abord le ×2 (limite sûre à 8 000 unités selon Daizenshuu 7) avant de forcer son corps jusqu'au ×4 pour repousser le Canon Garric.",
        sourceLabel: "Daizenshuu 7, p. 125 · DBZ ép. 30–31",
      },
      {
        era: "Saga Namek (ch. 312–313)",
        title: "Kaiō-ken ×10 et ×20 contre Freezer",
        detail:
          "À 3 millions de puissance de base, Goku tient le ×10 en continu et tente un ×20 fulgurant combiné au Kamehameha face à Freezer 50 %.",
        sourceLabel: "Daizenshuu 7, p. 125 · DBZ ép. 92",
      },
      {
        era: "Film DBZ n° 4 — La Menace de Namek (mars 1991) ☆",
        title: "Kaiō-ken ×100 contre Lord Slug",
        detail:
          "Après avoir reçu l'énergie transférée par Piccolo, Son Goku déploie un Kaiō-ken poussé à ×100 pour transpercer Lord Slug géant. Le multiplicateur ×100 n'est pas prononcé à l'écran mais explicitement documenté dans la brochure officielle du film (Toei Anime Fair '91 Spring).",
        sourceLabel: "Brochure officielle DBZ Film 4 (Toei Anime Fair '91 Spring, mars 1991)",
        animeOnly: true,
      },
      {
        era: "Tournoi de l'Autre Monde (DBZ ép. 199) ☆",
        title: "Super Kaiō-ken face à Paikūhan",
        detail:
          "Dans l'animé, Goku combine brièvement le Super Saiyan et le Kaiō-ken dans l'Autre Monde grâce à son corps de défunt moins fragile.",
        sourceLabel: "Chōzenshū 4, p. 134 · DBZ ép. 199",
        animeOnly: true,
      },
      {
        era: "Dragon Ball Super (ép. 39 & Tournoi du Pouvoir)",
        title: "Super Saiyan Blue Kaiō-ken ×10 / ×20",
        detail:
          "Le contrôle absolu du ki divin permet à Goku de superposer le Kaiō-ken au Super Saiyan Blue contre Hit puis Jiren.",
        sourceLabel: "Dragon Ball Super, ép. 39 & 109",
      },
    ],
    knownCounters: [
      {
        counterName: "Surcharge physiologique interne",
        howItWorks:
          "Dépasser le multiplicateur toléré par le corps provoque une douleur extrême, l'effondrement de l'endurance et un risque de destruction musculaire.",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 125",
        sourceHref: "/wiki/databooks/4#planche-125",
      },
    ],
    variantGuideQuotes: [
      {
        key: "var-kaio-super",
        variantName: "Super Kaiō-ken ☆",
        variantNameJa: "スーパー界王拳☆",
        quoteJa:
          "あの世一武道会のパイクーハン戦で使用。超サイヤ人第2段階にパワーアップした後、体内の気を瞬時に増幅し、さらなる能力を引き出した。超サイヤ人2を体得する前に、たった一度だけ使用した合体技である。",
        translationFr:
          "« Utilisé lors du tournoi de L'Autre Monde contre Paikūhan : il amplifie instantanément son ki interne en Super Saiyan pour frapper un adversaire dont il ne lisait pas les mouvements. Technique combinée utilisée une seule fois avant de maîtriser le Super Saiyan 2. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 139",
        sourceHref: "/wiki/databooks/19#planche-139",
        animeOnly: true,
      },
      {
        key: "var-kaio-x100",
        variantName: "Kaiō-ken ×100 ☆ (Film Lord Slug)",
        variantNameJa: "界王拳100倍☆",
        quoteJa:
          "ピッコロの気を受け継いだ悟空が、巨大化したスラッグを打ち破るために発動した界王拳100倍。",
        translationFr:
          "« Kaiō-ken ×100 déclenché par Son Goku après avoir reçu le ki de Piccolo pour transpercer Lord Slug géant dans le film DBZ n° 4 (*La Menace de Namek*). Non nommé à voix haute dans le film, ce multiplicateur figure dans la brochure officielle du film (Toei Anime Fair '91 Spring). »",
        sourceLabel: "Brochure officielle — DBZ Film 4 (Toei Anime Fair '91 Spring, mars 1991)",
        sourceHref: "/wiki/movies",
        animeOnly: true,
      },
    ],
    citations: [
      {
        key: "kaio-d7-125",
        title: "Limites physiologiques et multiplicateurs — Daizenshuu 7",
        tier: "databook",
        quoteJa:
          "体内の気を瞬時に増幅、パワー、スピード、防御力など、その者のあらゆる能力を倍増させる技。ただし、あまり実力とかけ離れた倍増は不可能で、ムリに倍数の高い界王拳を試みると自分の肉体が破壊されかねない。使用者の戦闘力8000のレベルで2倍、戦闘力300万で10倍が限界。考案者は北の界王だが、体得出来たのは悟空が初めてだった。",
        romaji:
          "Tainai no ki o shunji ni zōfuku, pawā, supīdo, bōgyoryoku nado, sono mono no arayuru nōryoku o baizō saseru waza… Shiyōsha no sentōryoku 8000 no reberu de nibai, sentōryoku 300-man de jūbai ga genkai.",
        translationFr:
          "« Technique amplifiant instantanément le ki interne pour multiplier toutes les capacités (force, vitesse, défense). Forcer un multiplicateur trop éloigné de son niveau risque de détruire son propre corps : la limite est de ×2 à 8 000 de puissance, et de ×10 à 3 millions. Imaginée par Kaïō du Nord, Son Goku fut le premier à la maîtriser. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 125",
        sourceHref: "/wiki/databooks/4#planche-125",
      },
      {
        key: "kaio-seg-81",
        title: "Classification officielle — Super Exciting Guide",
        tier: "databook",
        quoteJa:
          "体内の気を増幅させ、パワーやスピードなどの戦闘能力を倍増!!使用者が鍛えられていれば、技の強度も2倍、10倍、20倍…とアップ可能だ。",
        romaji:
          "Tainai no ki o zōfuku sase, pawā ya supīdo nado no sentō nōryoku o baizō!! Shiyōsha ga kitaerarete ireba, waza no kyōdo mo nibai, jūbai, nijūbai… to appu kanō da.",
        translationFr:
          "« Amplifie le ki dans le corps et multiplie les capacités de combat telles que la puissance et la vitesse !! Si l'utilisateur est suffisamment entraîné, l'intensité de la technique peut être portée à ×2, ×10, ×20… »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 81",
        sourceHref: "/wiki/databooks/6#planche-81",
      },
      {
        key: "kaio-anime-dbz30",
        title: "Avertissement de Kaïō lors du Kaiō-ken ×3 contre Vegeta",
        tier: "anime",
        speaker: "Kaïō du Nord — Dragon Ball Z, épisode 30 / DB Kai, ép. 14",
        quoteJa: "やめろ悟空！3倍の界王拳はお前の体がもたん！体がバラバラに砕け散ってしまうぞ！！",
        romaji:
          "Yamero Gokū! Sanbai no Kaiōken wa omae no karada ga motan! Karada ga barabara ni kudakechitte shimau zo!!",
        translationFr:
          "« Arrête Goku ! Ton corps ne résistera pas au Kaiō-ken triple ! Il risque d'éclater en morceaux !! » — Moment où Goku dépasse pour la première fois la limite fixée par son maître pour rivaliser avec Vegeta.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 30 · DB Kai, ép. 14",
        sourceHref: "/wiki/episodes",
      },
      {
        key: "kaio-anime-dbs39",
        title: "Combinaison Super Saiyan Blue + Kaiō-ken (DBS)",
        tier: "supervised",
        speaker: "Son Goku face à Hit — Dragon Ball Super, épisode 39",
        quoteJa:
          "超サイヤ人ブルーの完璧な気のコントロールと穏やかな心があればこそ、界王拳と組み合わせることができたんだ！",
        romaji:
          "Chō Saiya-jin Burū no kanpeki na ki no kontorōru to odayaka na kokoro ga areba koso, Kaiōken to kumiawaseru koto ga dekitan da!",
        translationFr:
          "« C'est uniquement grâce au contrôle parfait du ki et à l'esprit calme du Super Saiyan Blue que j'ai pu le combiner avec le Kaiō-ken ! » — Goku explique pourquoi le Super Saiyan classique (basé sur la colère) aurait été fatal avec le Kaiō-ken.",
        sourceLabel: "Transcription Animé — Dragon Ball Super, ép. 39",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["teleportation", "shunkan-ido"],
    ids: [129],
    jaHeadwords: ["瞬間移動"],
    searchTerms: ["瞬間移動", "Téléportation", "Shunkan Idō", "Shunkan Ido"],
    school: "Arts de la planète Yardrat (ヤードラット星)",
    segClassification: "Technique de ki — Type déplacement (気功技 8 移動型)",
    segCategory: "ki-movement",
    mechanics:
      "Technique apprise par Son Goku sur la planète Yardrat après l'explosion de Namek. En verrouillant la signature de ki d'une personne connue, l'utilisateur convertit instantanément son corps en flux énergétique pour réapparaître à côté d'elle, quelle que soit la distance (y compris entre le monde des vivants et l'Autre Monde).",
    execution:
      "Le pratiquant place généralement l'index et le majeur sur son front pour focaliser sa perception sur un ki précis (bien que Goku puisse l'exécuter sans ce geste en plein combat, comme lors du Kamehameha avec Téléportation).",
    strengthsAndLimits:
      "Permet d'emmener d'autres personnes par contact physique et de surprendre totalement un adversaire en combinant déplacement et attaque. Limite absolue documentée par les databooks : impossible de se téléporter vers un lieu où personne ne dégage un ki identifiable (contrairement au Kai Kai de Kibito/Kaïōshin).",
    notableVariants: [
      "Kamehameha avec Téléportation (瞬間移動かめはめ波)",
      "Téléportation depuis l'Au-delà (あの世からの瞬間移動)",
    ],
    citations: [
      {
        key: "shunkan-d7-140",
        title: "Principe et limite de perception du ki — Daizenshuu 7",
        tier: "databook",
        quoteJa:
          "悟空が、ナメック星から脱出した時、たまたま訪れたヤードラット星に住む宇宙人から習った技。この瞬間移動は、人の気を感知して、相手のいる場所へと移動する。そのため知っている人や気が存在していない所への移動は不可能である。セルは、悟空とともに瞬間移動をした時にこの移動方法を覚えた。",
        romaji:
          "Gokū ga, Namekku-sei kara dasshutsu shita toki, tamatama otozureta Yādoratto-sei ni sumu uchūjin kara naratta waza. Kono Shunkan Idō wa, hito no ki o kanchi shite, aite no iru basho e to idō suru.",
        translationFr:
          "« Technique apprise par Goku auprès des habitants de la planète Yardrat après sa fuite de Namek. Elle détecte le ki d'une personne pour se déplacer à son emplacement ; il est donc impossible de se rendre dans un lieu dépourvu de ki ou de personne connue. Cell l'assimila lorsqu'il fut téléporté avec Goku. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 140 · Chōzenshū 4, p. 153",
        sourceHref: "/wiki/databooks/4#planche-140",
      },
      {
        key: "shunkan-seg-82",
        title: "Synergie offensive — Super Exciting Guide",
        tier: "databook",
        quoteJa:
          "知人の気を感知して、その人物がいる場所にワープする!!知人がいない場所への移動はできない。移動型の技を、基本型や攻撃サポート型の技と同時に使うことで、戦い方の幅をグーンと広げることが可能。",
        romaji:
          "Chijin no ki o kanchi shite, sono jinbutsu ga iru basho ni wāpu suru!! Chijin ga inai basho e no idō wa dekinai.",
        translationFr:
          "« Détecte le ki d'une connaissance et se téléporte à l'endroit où elle se trouve !! Impossible de se déplacer là où ne se trouve aucune connaissance. Combiner une technique de déplacement avec une attaque de type basique élargit considérablement l'éventail tactique. »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 82",
        sourceHref: "/wiki/databooks/6#planche-82",
      },
      {
        key: "shunkan-anime-dbz123",
        title: "Démonstration de Goku à son retour sur Terre",
        tier: "anime",
        speaker: "Son Goku — Dragon Ball Z, épisode 123 / DB Kai, ép. 58",
        quoteJa:
          "スピードとは違うんだ。光になって一瞬で移動するんだ。ただし、その場所にいる誰かの気を探り当てなきゃダメなんだがな。",
        romaji:
          "Supīdo to wa chigaun da. Hikari ni natte isshun de idō surun da. Tadashi, sono basho ni iru dareka no ki o saguriatenakya dame nan da ga na.",
        translationFr:
          "« Ce n'est pas de la vitesse pure : je deviens lumière et je me déplace en un instant. Par contre, je dois obligatoirement repérer le ki de quelqu'un qui se trouve à destination. » — Explication de Goku à ses amis après être allé chercher les lunettes de Tortue Géniale à Kame House en une seconde.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 123 · DB Kai, ép. 58",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["makankosappo"],
    ids: [494],
    jaHeadwords: ["魔貫光殺砲"],
    searchTerms: ["魔貫光殺砲", "Makankosappo", "Makankōsappō"],
    school: "Clan Démon / Guerriers Nameks (Piccolo)",
    segClassification: "Technique de ki — Type concentré (気功技 5 集中型)",
    segCategory: "ki-focused",
    mechanics:
      "Technique développée par Piccolo durant cinq ans après sa défaite au 23e Tenkaichi Budokai dans le but initial de tuer Son Goku. Elle concentre l'intégralité du ki en un point minuscule au bout de deux doigts afin de projeter un rayon central entouré d'un anneau spiralé à la force de pénétration comparable à une foreuse.",
    execution:
      "Piccolo pose l'index et le majeur sur son front pour concentrer son ki pendant plusieurs minutes (au début de DBZ), puis projette le bras vers sa cible. Le rayon perce net les armures et les corps d'adversaires bien plus puissants que l'utilisateur.",
    strengthsAndLimits:
      "Sa force de pénétration est exceptionnelle : elle transperce Raditz (et Goku qui le retenait) alors que le niveau de combat de Piccolo était très inférieur. Son principal défaut est le long temps de charge requis, laissant l'utilisateur vulnérable si un allié ne retient pas l'ennemi.",
    citations: [
      {
        key: "makan-d7-157",
        title: "Notice officielle — Daizenshuu 7 (技事典)",
        tier: "databook",
        quoteJa:
          "第23回天下一武道会で悟空に負けたピッコロが、修行の末編み出した技。悟空を倒すのが目的の技であったが、ラディッツとの戦闘で初めて使用することになった。指先に集中させた気を、らせん状にして発射。一点集中型の技で、その威力は相手の身体を貫き通してしまうほど。",
        romaji:
          "Dai nijūsan-kai Tenkaichi Budōkai de Gokū ni maketa Pikkoro ga, shugyō no sue amidashita waza… Yubisaki ni shūchū saseta ki o, rasen-jō ni shite hassha.",
        translationFr:
          "« Technique mise au point par Piccolo après sa défaite contre Son Goku au 23e Tenkaichi Budokai. Conçue pour vaincre Goku, elle fut utilisée pour la première fois face à Raditz. Le ki concentré au bout des doigts est tiré en spirale ; cette attaque focalisée en un point est assez puissante pour transpercer le corps de l'ennemi. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 157 · Chōzenshū 4, p. 172",
        sourceHref: "/wiki/databooks/4#planche-157",
      },
      {
        key: "makan-seg-79",
        title: "Physique du faisceau fin — Super Exciting Guide",
        tier: "databook",
        quoteJa:
          "気の束が細くなると貫通力や切断力がアップ!!細い気の束は槍のように突き刺す効果を、太い気の束は大砲のような破壊力を持つ!!らせんをまとった気を指先から放つ、ラディッツ戦で使った技。ドリルのようなすさまじい貫通力を誇るが、気をためるのに時間がかかるのが難点。",
        romaji:
          "Ki no taba ga hosoku naru to kantsūryoku ya setsudanryoku ga appu!! Doriru no yō na susamajii kantsūryoku o hokoru ga, ki o tameru no ni jikan ga kakaru no ga nanten.",
        translationFr:
          "« Plus le faisceau de ki est fin, plus sa force de pénétration et de coupe augmente !! Un faisceau fin perce comme une lance, tandis qu'un faisceau épais détruit comme un canon. Le Makankōsappō possède une force de pénétration redoutable semblable à une foreuse, mais son point faible est le temps nécessaire pour accumuler le ki. »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 79",
        sourceHref: "/wiki/databooks/6#planche-79",
      },
      {
        key: "makan-anime-dbz4",
        title: "Lecture du scouter de Raditz face à la montée du ki",
        tier: "anime",
        speaker: "Raditz & Piccolo — Dragon Ball Z, épisode 4 / DB Kai, ép. 3",
        quoteJa: "なっ…戦闘力が1330！？しかも一点に集中してやがる！！ — くらえっ！魔貫光殺砲！！",
        romaji:
          "Na… sentōryoku ga sen-sanbyaku-sanjū!? Shikamo itten ni shūchū shite yagaru!! — Kurae! Makankōsappō!!",
        translationFr:
          "« Quoi… sa force de combat monte à 1 330 ?! Et en plus il la concentre tout entière en un seul point !! — Prends ça ! Makankōsappō !! » — Le scouter de Raditz enregistre l'explosion de puissance concentrée au bout des doigts de Piccolo (puis 1 480 au second tir).",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 4–5 · DB Kai, ép. 3",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["masenko"],
    ids: [147],
    jaHeadwords: ["魔閃光"],
    searchTerms: ["魔閃光", "Masenko", "Masenkō"],
    school: "Clan Démon / Piccolo (enseignée à Son Gohan)",
    segClassification: "Technique de ki — Type basique (気功技 1 基本型)",
    segCategory: "ki-basic",
    mechanics:
      "Technique offensive de l'école démoniaque transmise par Piccolo à Son Gohan lors de l'entraînement préparant l'arrivée des Saiyans. Elle projette une décharge rapide de ki doré concentré devant le front.",
    execution:
      "L'utilisateur croise ou superpose ses deux mains paumes vers l'extérieur devant le front pour rassembler rapidement son ki (« Ma… sen… »), puis tend les bras d'un geste vif vers l'avant (« …kō !! »).",
    strengthsAndLimits:
      "Plus rapide à dégainer qu'un Kamehameha chargé, elle reflète particulièrement bien les explosions de colère de Son Gohan (atteignant 2 800 unités contre Nappa à l'âge de 5 ans). Elle sera ensuite transmise par Gohan du Futur à Trunks du Futur.",
    citations: [
      {
        key: "masenko-seg-75",
        title: "Notice officielle — Super Exciting Guide",
        tier: "databook",
        quoteJa:
          "額の前で交差させた両手に気を集め手を突き出すと同時に放つ!! サイヤ人戦に備え、ピッコロが悟飯に伝授した。",
        romaji:
          "Hitai no mae de kōsa saseta ryōte ni ki o atsume te o tsukidasu to dōji ni hanatsu!! Saiya-jin-sen ni sonae, Pikkoro ga Gohan ni denju shita.",
        translationFr:
          "« Il concentre son ki dans ses deux mains croisées devant le front et le projette en tendant les bras !! Piccolo l'a transmise à Son Gohan en prévision du combat contre les Saiyans. »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 75 · Chōzenshū 4, p. 173",
        sourceHref: "/wiki/databooks/6#planche-75",
      },
      {
        key: "masenko-anime-dbz28",
        title: "Explosion de colère de Gohan après le sacrifice de Piccolo",
        tier: "anime",
        speaker: "Son Gohan & Nappa — Dragon Ball Z, épisode 28 / DB Kai, ép. 12",
        quoteJa: "ピッコロさ――ん！！魔閃光――っ！！ — なっ…戦闘力2800だと！？",
        romaji: "Pikkoro-sān!! Masenkō!! — Na… sentōryoku nisen-happyaku da to!?",
        translationFr:
          "« Piccolo-san !! Masenkō !! — Quoi… une force de combat de 2 800 ?! » — Déchaîné par la mort de son mentor, Gohan libère un Masenkō qui surprend Nappa et lui engourdit le bras.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 28 · Manga Tome 19, chap. 223",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["kienzan"],
    ids: [159],
    jaHeadwords: ["気円斬"],
    searchTerms: ["気円斬", "Kienzan"],
    school: "Création originale de Krilin (クリリン)",
    segClassification: "Technique de ki — Type métamorphose (気功技 3 変化型)",
    segCategory: "ki-morph",
    mechanics:
      "Technique mise au point par Krilin qui, au lieu de faire exploser son ki, le façonne en un disque plat tournant à très haute vitesse. Cette rotation transforme le ki en lame circulaire comparable à une scie électrique capable de trancher presque n'importe quelle matière.",
    execution:
      "L'utilisateur lève une main paume vers le ciel pour matérialiser le disque énergétique tournoyant, puis le lance horizontalement vers sa cible.",
    strengthsAndLimits:
      "Pouvoir tranchant redoutable même contre des ennemis infiniment plus puissants : il manque de décapiter Nappa (sauvé par l'avertissement de Vegeta) et sectionne la queue de Freezer 2e forme sur Namek. Sa trajectoire est en revanche linéaire dans sa version de base, et le disque peut être esquivé si l'ennemi le repère à temps (Freezer en développera une variante à tête chercheuse).",
    variantGuideQuotes: [
      {
        key: "var-kienzan-barrage",
        variantName: "Kienzan en rafale",
        variantNameJa: "連続気円斬",
        quoteJa:
          "気円斬 派生技。数十発放ち相手を囲むように浮遊させ、合図とともに一斉に相手めがけて攻撃を仕掛ける技。",
        translationFr:
          "« Technique dérivée du Kienzan consistant à tirer plusieurs dizaines de disques, à les faire flotter en cercle autour de l'adversaire puis à les lancer tous ensemble à un signal. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 144",
        sourceHref: "/wiki/databooks/19#planche-144",
      },
    ],
    citations: [
      {
        key: "kienzan-d7-128",
        title: "Notice officielle — Daizenshuu 7 (技事典)",
        tier: "databook",
        quoteJa:
          "気を鋭い刃にかえ発射する、クリリンの編み出した技。まず、高く掲げた手のひらに、高速で回転する円盤状の気が出現させ、前方へ投げ出す。この気の回転が、電気ノコギリのように相手を鋭く切り裂くのである。",
        romaji:
          "Ki o surudoi yaiba ni kae hassha suru, Kuririn no amidashita waza… Kono ki no kaiten ga, denki nokogiri no yō ni aite o surudoku kirisaku no de aru.",
        translationFr:
          "« Technique mise au point par Krilin transformant son ki en lame tranchante. Il forme au-dessus de sa paume levée un disque de ki tournant à grande vitesse qu'il projette vers l'avant : cette rotation découpe l'adversaire tel une scie électrique. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 128",
        sourceHref: "/wiki/databooks/4#planche-128",
      },
      {
        key: "kienzan-seg-77",
        title: "Principe de métamorphose du ki — Super Exciting Guide",
        tier: "databook",
        quoteJa:
          "高速回転する気の円盤が、鋭利な刃物と化して飛んでいく!!クリリンの技を真似てか、フリーザは悟空を追尾する気円斬を繰りだした。",
        romaji:
          "Kōsoku kaiten suru ki no enban ga, eiri na hamono to kashite tonde iku!! Kuririn no waza o manete ka, Furīza wa Gokū o tsuibi suru Kienzan o kuridashita.",
        translationFr:
          "« Un disque de ki tournant à grande vitesse file dans les airs telle une lame tranchante !! Comme pour imiter la technique de Krilin, Freezer a lancé un Kienzan à tête chercheuse poursuivant Son Goku. »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 77",
        sourceHref: "/wiki/databooks/6#planche-77",
      },
      {
        key: "kienzan-anime-dbz27",
        title: "Avertissement de Vegeta à Nappa",
        tier: "anime",
        speaker: "Vegeta — Dragon Ball Z, épisode 27 / DB Kai, ép. 12",
        quoteJa: "よけろナッパ！！そいつはヤバイ！！",
        romaji: "Yokero Nappa!! Soitsu wa yabai!!",
        translationFr:
          "« Esquive, Nappa !! Ce truc est dangereux !! » — Vegeta perçoit immédiatement le pouvoir tranchant mortel du Kienzan de Krilin alors que Nappa s'apprêtait à l'encaisser de plein fouet.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 27 · Manga Tome 19, chap. 221",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["kikoho"],
    ids: [174],
    jaHeadwords: ["気功砲"],
    searchTerms: ["気功砲", "Kikoho", "Kikōhō", "Shin Kikōhō"],
    school: "École de la Grue (Tsuru-sen-ryū · 鶴仙流)",
    segClassification: "Technique de ki — Type kiai (気功技 2 気合い型)",
    segCategory: "ki-kiai",
    mechanics:
      "Arcane suprême de l'École de la Grue. Contrairement aux vagues de ki visibles comme le Kamehameha, le Kikōhō focalise un « kiai » massif d'énergie vitale à travers un cadre formé par les mains et le libère sous forme d'une onde de pression invisible d'une puissance destructrice démesurée.",
    execution:
      "Tenshinhan forme un triangle (ou losange) avec ses pouces et ses index, vise la cible à travers cette fenêtre et projette d'un seul coup une énorme part de son énergie vitale.",
    strengthsAndLimits:
      "Puissance bien supérieure à celle d'un Kamehameha de même niveau (capable de raser le ring du Tenkaichi Budokai ou, en version Shin Kikōhō, de clouer au sol Cell 2e forme). Contrepartie dramatique : la technique puise directement dans l'énergie vitale et peut tuer son propre utilisateur en cas d'abus.",
    notableVariants: ["Shin Kikōhō (新気功砲 — Nouveau Kikōhō, utilisé contre Cell 2e forme)"],
    variantGuideQuotes: [
      {
        key: "var-kikoho-shin",
        variantName: "Shin Kikōhō (Nouveau Kikōhō)",
        variantNameJa: "新気功砲",
        quoteJa:
          "気功砲の威力を増した技。厳しい修業により気の放出能力を向上させたことで、より高い威力を持つ攻撃となった。18号を吸収しようとしたセルの動きを封じるために放った技だが、力つきて倒れてしまった。",
        translationFr:
          "« Technique accroissant la puissance du Kikōhō grâce à un entraînement rigoureux améliorant la capacité de libération du ki. Lancée pour bloquer Cell qui tentait d'absorber C-18, au point que Tenshinhan s'effondra d'épuisement. » (1re app. : chap. 373)",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 145",
        sourceHref: "/wiki/databooks/19#planche-145",
      },
    ],
    citations: [
      {
        key: "kikoho-c4-145",
        title: "Notice officielle — Chōzenshū 4 (技事典)",
        tier: "databook",
        quoteJa:
          "鶴仙流の奥義。気合いを一点に集中し、全身の気を放出させる。かめはめ波を代表とする気功波系の技との大きな違いは、その軌跡を見ることができないことにある。その破壊力は天下一武道会の武舞台を一瞬で消滅させてしまうほど強力なものだ。この技は、体内の気を大量に消費するため、一発勝負に出るときにしか使えない。",
        romaji:
          "Tsuru-sen-ryū no ōgi. Kiai o itten ni shūchū shi, zenshin no ki o hōshutsu saseru. Kamehameha o daihyō to suru kikōha-kei no waza to no ōkina chigai wa, sono kiseki o miru koto ga dekinai koto ni aru.",
        translationFr:
          "« Arcane suprême de l'École de la Grue. Il concentre son kiai en un point et libère tout le ki de son corps. Sa grande différence avec le Kamehameha réside dans le fait que sa trajectoire est invisible. Sa puissance peut pulvériser en un instant l'aire du Tenkaichi Budokai ; consommant une immense quantité de ki interne, elle ne s'emploie qu'en jouant le tout pour le tout. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 145",
        sourceHref: "/wiki/databooks/19#planche-145",
      },
      {
        key: "kikoho-seg-76",
        title: "Technique à haut risque — Super Exciting Guide",
        tier: "databook",
        quoteJa:
          "手のひらで狙いを定め、気合いを一気に放出!! 気の消耗が激しく、下手をすると使用者自身が力尽きてしまうハイリスクな技。",
        romaji:
          "Te no hira de nerai o sadame, kiai o ikki ni hōshutsu!! Ki no shōmō ga hageshiku, heta o suru to shiyōsha jishin ga chikaratsukite shimau hai risuku na waza.",
        translationFr:
          "« Il vise avec les paumes et libère le kiai d'un seul coup !! Une technique à haut risque qui consomme énormément de ki et peut aller jusqu'à épuiser mortellement l'utilisateur lui-même. »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 76",
        sourceHref: "/wiki/databooks/6#planche-76",
      },
      {
        key: "kikoho-anime-db99",
        title: "Mise en garde de Tortue Géniale au 22e Tenkaichi Budokai",
        tier: "anime",
        speaker: "Tortue Géniale — Dragon Ball, épisode 99",
        quoteJa:
          "気功砲じゃと！？いかん、あれはかめはめ波の比ではない威力を持つが、使い手の寿命をも縮める禁じ手じゃ！",
        romaji:
          "Kikōhō ja to!? Ikan, are wa Kamehameha no hi de wa nai iryoku o motsu ga, tsukaite no jumyō o mo chijimeru kinjite ja!",
        translationFr:
          "« Le Kikōhō ?! C'est terrible : sa puissance est sans commune mesure avec le Kamehameha, mais c'est une technique interdite qui raccourcit même l'espérance de vie de son utilisateur ! »",
        sourceLabel: "Transcription Animé — Dragon Ball, ép. 99 · Manga Tome 11, chap. 133",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["dodompa", "dodonpa"],
    ids: [173],
    jaHeadwords: ["どどん波"],
    searchTerms: ["どどん波", "Dodompa", "Dodonpa"],
    school: "École de la Grue (Tsuru-sen-ryū · 鶴仙流)",
    segClassification: "Technique de ki — Type concentré (気功技 5 集中型)",
    segCategory: "ki-focused",
    mechanics:
      "Technique d'assassinat secrète inventée par Maître des Grues (Tsuru Sennin) et pratiquée par Tao Pai Pai, Tenshinhan et Chaozu. Elle concentre le ki au bout de l'index pour tirer un rayon brûlant et rapide à courte ou moyenne portée.",
    execution:
      "L'utilisateur pointe son index vers la cible et déclenche instantanément un fin faisceau de ki concentré sans longue incantation.",
    strengthsAndLimits:
      "Plus rapide à déclencher que le Kamehameha initial et plus meurtrière à niveau de ki comparable lors de sa première apparition (Tao Pai Pai terrasse Goku à la Tour Karin, ne manquant de le tuer que grâce à la Dragon Ball à 4 étoiles). Sa version cyborg (Super Dodompa) peut néanmoins être dissipée par un kiai supérieur.",
    variantGuideQuotes: [
      {
        key: "var-dodonpa-super",
        variantName: "Super Dodompa",
        variantNameJa: "スーパーどどん波",
        quoteJa:
          "孫悟空に敗れてサイボーグ化した桃白白が、右腕に仕込んだ大砲からパワーアップしたどどん波を発射する。ロックオンした相手を必ず仕留める。",
        translationFr:
          "« Vaincu par Son Goku et transformé en cyborg, Tao Pai Pai tire un Dodompa surpuissant depuis le canon dissimulé dans son bras droit, achevant infailliblement la cible verrouillée. » (1re app. : chap. 172)",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 143",
        sourceHref: "/wiki/databooks/4#planche-143",
      },
    ],
    citations: [
      {
        key: "dodonpa-d7-148",
        title: "Origine et école — Daizenshuu 7 (技事典)",
        tier: "databook",
        quoteJa:
          "どどん波【初】其之八十六【系】気功【人】桃白白、天津飯、餃子【特】鶴仙人が編み出した鶴仙流暗殺奥義。指先に気を集中させて放つ。",
        romaji:
          "Dodonpa [Hatsu] Sono hachijū-roku [Kei] Kikō [Jin] Taopaipai, Tenshinhan, Chaozu [Toku] Tsuru Sennin ga amidashita Tsuru-sen-ryū ansatsu ōgi.",
        translationFr:
          "« Dodonpa [1re app.] Chap. 86 [Cat.] Kikō [Util.] Tao Pai Pai, Tenshinhan, Chaozu [Part.] Arcane secret d'assassinat de l'École de la Grue mis au point par Maître des Grues. Concentre le ki au bout du doigt avant de le projeter. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 148 · Super Exciting Guide, p. 79",
        sourceHref: "/wiki/databooks/4#planche-148",
      },
      {
        key: "dodonpa-anime-db59",
        title: "Première utilisation par Tao Pai Pai contre Son Goku",
        tier: "anime",
        speaker: "Tao Pai Pai — Dragon Ball, épisode 59",
        quoteJa: "このどどん波を受けて生きていた者は一人もおらん！死ねい！！",
        romaji: "Kono Dodonpa o ukete ikite ita mono wa hitori mo oran! Shinei!!",
        translationFr:
          "« Personne n'a jamais survécu après avoir encaissé ce Dodonpa ! Meurs !! » — Tao Pai Pai abat Son Goku d'un seul tir au pied de la Tour Karin.",
        sourceLabel: "Transcription Animé — Dragon Ball, ép. 59 · Manga Tome 8, chap. 86",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["morsure-du-soleil", "taiyoken"],
    ids: [176],
    jaHeadwords: ["太陽拳"],
    searchTerms: ["太陽拳", "Morsure du soleil", "Taiyōken", "Taiyoken"],
    school: "École de la Grue (Tsuru-sen-ryū · 鶴仙流)",
    segClassification: "Technique de ki — Type soutien offensif (気功技 7 攻撃サポート型)",
    segCategory: "ki-support",
    mechanics:
      "Technique tactique de l'École de la Grue convertissant le ki rassemblé dans le haut du corps en un flash lumineux intense émis devant le visage. L'intensité de l'éblouissement croît directement avec la quantité de ki engagée.",
    execution:
      "Les mains sont portées près des tempes ou du visage, doigts écartés, et le pratiquant libère un éclair aveuglant tout en fermant les yeux.",
    strengthsAndLimits:
      "Ne cause aucun dégât direct mais neutralise temporairement des adversaires immensément plus puissants (Vegeta Oozaru, Dodoria, Freezer, Piccolo/Trunks face à Cell). Elle peut être contrée par des lunettes de soleil (Goku au 22e Tenkaichi Budokai) ou par un adversaire combattant uniquement à la détection du ki.",
    knownCounters: [
      {
        counterName: "Lunettes de soleil (22e Tenkaichi Budokai)",
        howItWorks:
          "Son Goku emprunte les lunettes de soleil de Tortue Géniale en plein match pour annuler totalement l'éblouissement de Tenshinhan et contre-attaquer.",
        sourceLabel: "Manga Tome 11 · DB ép. 97",
      },
      {
        counterName: "Combat à la perception du ki",
        howItWorks:
          "Un adversaire entraîné à lire le ki plutôt qu'à se fier à sa vue peut localiser l'utilisateur même aveuglé.",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 159",
        sourceHref: "/wiki/databooks/19#planche-159",
      },
    ],
    citations: [
      {
        key: "taiyo-c4-159",
        title: "Conversion du ki en lumière — Chōzenshū 4 (技事典)",
        tier: "databook",
        quoteJa:
          "鶴仙流の技。上半身に気のエネルギーを集め、光のエネルギーに変換し、顔の前面を発光させる。相手の目をくらませたり、戦闘から退却する際に使われる。光の量は、その人物の気の強さに関係し、使用する気が多ければ多いほど、光源は強くなる。鶴仙流以外では、はじめてこの技を使ったのは悟空であった。",
        romaji:
          "Tsuru-sen-ryū no waza. Jōhanshin ni ki no enerugī o atsume, hikari no enerugī ni henkan shi, kao no zenmen o hakkō saseru.",
        translationFr:
          "« Technique de l'École de la Grue. Elle rassemble le ki dans le haut du corps pour le convertir en énergie lumineuse devant le visage afin d'aveugler l'ennemi ou de battre en retraite. L'intensité lumineuse dépend de la puissance du ki employé. Hors de l'École de la Grue, Son Goku fut le premier à l'utiliser. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 159 · Daizenshuu 7, p. 145",
        sourceHref: "/wiki/databooks/19#planche-159",
      },
      {
        key: "taiyo-anime-db96",
        title: "Révélation de la Morsure du Soleil au 22e Tenkaichi Budokai",
        tier: "anime",
        speaker: "Tenshinhan — Dragon Ball, épisode 96",
        quoteJa: "太陽拳！！その目で太陽の光を直視するがいい！",
        romaji: "Taiyōken!! Sono me de taiyō no hikari o chokushi suru ga ii!",
        translationFr:
          "« Morsure du Soleil !! Contemple donc la lumière du soleil en plein visage ! » — Tenshinhan aveugle Jackie Chun lors de la demi-finale du 22e Tenkaichi Budokai.",
        sourceLabel: "Transcription Animé — Dragon Ball, ép. 96 · Manga Tome 11, chap. 124",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["canon-garric", "galick-gun"],
    ids: [188],
    jaHeadwords: ["ギャリック砲"],
    searchTerms: ["ギャリック砲", "Canon Garric", "Galick Gun", "Garrick"],
    school: "Lignée Royale Saiyan (Vegeta)",
    segClassification: "Technique de ki — Type basique (気功技 1 基本型)",
    segCategory: "ki-basic",
    mechanics:
      "Attaque signature de Vegeta lors de son arrivée sur Terre, décrite par Chōzenshū 4 comme sa propre version du Kamehameha. Le ki émis depuis les deux paumes orientées vers la cible fusionne en un torrent violet capable de réduire la Terre en poussière.",
    execution:
      "Vegeta se penche latéralement, ramène les deux mains dos à dos ou superposées sur son flanc dans une aura violette, puis tend les bras vers l'adversaire paumes orientées en avant pour pousser le flux de ki.",
    strengthsAndLimits:
      "À puissance égale, elle rivalise exactement avec le Kamehameha Kaiō-ken ×3 de Son Goku ; ce dernier est contraint de pousser jusqu'au Kaiō-ken ×4 pour briser l'égalité et repousser le Canon Garric dans l'espace.",
    variantGuideQuotes: [
      {
        key: "var-galick-super",
        variantName: "Super Canon Garric ☆",
        variantNameJa: "超ギャリック砲☆",
        quoteJa:
          "『DBGT』で黄金大猿化したベジータの必殺技。ベジータのギャリック砲よりさらに威力が増している。地球に向けて放ち、地球の人々を殺そうとして悟空を挑発した。超サイヤ人4になった悟空を追い詰めるほどの威力。",
        translationFr:
          "« Technique ultime de Vegeta transformé en Singe géant doré dans *DBGT*, encore plus puissante que le Canon Garric habituel : tirée vers la Terre pour provoquer Goku, elle accule même Son Goku Super Saiyan 4. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 146",
        sourceHref: "/wiki/databooks/19#planche-146",
        animeOnly: true,
      },
    ],
    citations: [
      {
        key: "galick-c4-146",
        title: "Comparaison officielle avec le Kamehameha — Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "ベジータ版かめはめ波。かめはめ波との違いは、気を打ち出すときの手の形にある。手の平を打ち出したい相手のほうに向け、気を押し出すように発射する。ふたつの手の平から出された気がひとつになり、強力な気の奔流となるのである。ベジータがこの技を使用したとき、悟空は4倍界王拳かめはめ波をもってして、初めて打ち消すことができた。",
        romaji:
          "Bejīta-ban Kamehameha. Kamehameha to no chigai wa, ki o uchidasu toki no te no katachi ni aru… Bejīta ga kono waza o shiyō shita toki, Gokū wa yonbai Kaiōken Kamehameha o motte shite, hajimete uchikesu koto ga dekita.",
        translationFr:
          "« La version du Kamehameha propre à Vegeta. La différence réside dans la position des mains : il oriente ses paumes vers la cible et pousse le ki pour former un puissant torrent d'énergie. Lorsque Vegeta l'utilisa, Son Goku dut recourir au Kamehameha avec Kaiō-ken ×4 pour parvenir enfin à l'annuler. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 146 · Super Exciting Guide, p. 75",
        sourceHref: "/wiki/databooks/19#planche-146",
      },
      {
        key: "galick-anime-dbz31",
        title: "Menace de destruction de la Terre — Duel de rayons",
        tier: "anime",
        speaker: "Vegeta — Dragon Ball Z, épisode 31 / DB Kai, ép. 14",
        quoteJa: "よけてみろ！！この地球ごと木っ端微塵にしてやる！！ギャリック砲――っ！！",
        romaji: "Yokete miro!! Kono Chikyū-goto koppamijin ni shite yaru!! Gyarikku Hō!!",
        translationFr:
          "« Essaie donc d'esquiver !! Je vais te réduire en poussière avec cette planète tout entière !! Canon Garric !! » — Vegeta force Goku à affronter le rayon de front pour sauver la Terre.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 31 · Manga Tome 20, chap. 231",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["final-flash"],
    ids: [454],
    jaHeadwords: ["ファイナルフラッシュ"],
    searchTerms: ["ファイナルフラッシュ", "Final Flash", "Final flash"],
    school: "Lignée Royale Saiyan (Super Vegeta)",
    segClassification: "Technique de ki — Type basique à charge maximale (気功技)",
    segCategory: "ki-basic",
    mechanics:
      "Super technique ultime développée par Vegeta après son entraînement dans la Salle de l'Esprit et du Temps. Il concentre la totalité du ki de son corps dans ses deux mains écartées puis réunies, générant des décharges électriques qui distordent l'atmosphère et attirent tout vers lui avant de libérer un rayon doré capable de pulvériser une planète.",
    execution:
      "Vegeta écarte largement les bras pour charger son énergie dans chaque paume crépitante, puis les ramène devant lui poignets joints, paumes ouvertes vers la cible, en resserrant le faisceau au dernier instant pour épargner la Terre.",
    strengthsAndLimits:
      "Sa puissance brute suffit à arracher tout le côté droit supérieur de Cell Forme Parfaite (pourtant nettement supérieur à Super Vegeta). En contrepartie, son temps de charge est très long et sa dépense énergétique si extrême que les databooks précisent qu'elle ne peut être lancée qu'après avoir dépassé les limites du Super Saiyan.",
    citations: [
      {
        key: "ff-d7-153",
        title: "Notice officielle — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "超ベジータの超必殺技。全身の気を両手に集積して相手に放つ。気を集積中、両手の平は放電状態となり、まわりの大気は歪み、すべてのものを吸い寄せてしまう。エネルギー消費率が高く、超サイヤ人の限界を超えた状態でしか放つことができない。地球を軽々と破壊してしまうほどの威力があり、ねらいを定めることで攻撃圏を絞ることもできる。",
        romaji:
          "Chō Bejīta no chō-hissatsuwaza. Zenshin no ki o ryōte ni shūseki shite aite ni hanatsu… Enerugī shōhiritsu ga takaku, Chō Saiya-jin no genkai o koeta jōtai de shika hanatsu koto ga dekinai.",
        translationFr:
          "« Super technique ultime de Super Vegeta. Durant la charge dans ses deux mains, ses paumes crépitent d'électricité, l'atmosphère se déforme et attire tout vers lui. Très gourmande en énergie, elle ne peut être lancée qu'en dépassant les limites du Super Saiyan. Sa puissance détruirait aisément la Terre, mais il peut resserrer son rayon d'action en visant précisément. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 153 · Chōzenshū 4, p. 168",
        sourceHref: "/wiki/databooks/4#planche-153",
      },
      {
        key: "ff-seg-75",
        title: "Contrôle de la zone d'impact — Super Exciting Guide",
        tier: "databook",
        quoteJa:
          "両手にためた放電状態の気を、狙いを定めて一気に放つ！攻撃範囲は狭いが、地球を消しとばすほどの威力だ!!",
        romaji:
          "Ryōte ni tameta hōden jōtai no ki o, nerai o sadamete ikki ni hanatsu! Kōgeki han'i wa semai ga, Chikyū o keshitobasu hodo no iryoku da!!",
        translationFr:
          "« Il vise et libère d'un coup le ki en état de décharge électrique accumulé dans ses deux mains ! La zone d'attaque est étroite, mais sa puissance suffit à pulvériser la Terre !! »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 75",
        sourceHref: "/wiki/databooks/6#planche-75",
      },
      {
        key: "ff-anime-dbz162",
        title: "Défi lancé à Cell Forme Parfaite",
        tier: "anime",
        speaker: "Vegeta — Dragon Ball Z, épisode 162 / DB Kai, ép. 81",
        quoteJa:
          "もしお前にそれだけの自信があるなら、このオレの技をまともに受けてみろ！！ファイナルフラッシュ――っ！！",
        romaji:
          "Moshi omae ni sore dake no jishin ga aru nara, kono ore no waza o matomo ni ukete miro!! Fainaru Furasshu!!",
        translationFr:
          "« Si tu as autant confiance en toi, encaisse donc cette technique de plein fouet !! Final Flash !! » — Vegeta provoque l'orgueil de Cell pour l'empêcher d'esquiver le tir.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 162 · Manga Tome 32, chap. 384",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["big-bang", "big-bang-attack"],
    ids: [262],
    jaHeadwords: ["ビッグバンアタック"],
    searchTerms: ["ビッグバンアタック", "Big Bang Attack", "Big bang"],
    school: "Lignée Royale Saiyan (Super Saiyan Vegeta)",
    segClassification: "Technique de ki — Type basique explosif (気功技)",
    segCategory: "ki-basic",
    mechanics:
      "Technique créée par Vegeta après son éveil au Super Saiyan. Chōzenshū 4 la décrit comme la version Super Saiyan du Canon Garric : au lieu d'un rayon large, Vegeta condense son ki en une unique sphère explosive concentrant des dégâts colossaux sur un périmètre précis.",
    execution:
      "Vegeta tend un seul bras vers l'avant, paume ouverte face à l'adversaire, et projette une sphère lumineuse de ki condensé qui détonne à l'impact.",
    strengthsAndLimits:
      "Plus rapide à déclencher que le Final Flash et alors technique la plus puissante de Vegeta lors de la saga des Cyborgs (elle pulvérise instantanément C-19 en creusant un cratère net). Vegetto l'emploie également dans l'anime contre Majin Boo.",
    citations: [
      {
        key: "bb-c4-167",
        title: "Différence avec le Canon Garric — Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "人造人間19号をたやすく破壊したこの技は、超サイヤ人ベジータ版のギャリック砲とも言える。まず片手を前方にかかげ、その手の平から気の球を発射する。ひと固まりに凝縮された気は、ギャリック砲が広い範囲を攻撃するのに対し、ある特定の範囲内だけに多大なダメージを与えることができる。威力的にも、当時のベジータの最強技であった。",
        romaji:
          "Jinzōningen jūkyū-gō o tayasuku hakai shita kono waza wa, Chō Saiya-jin Bejīta-ban no Gyarikku Hō to mo ieru… Iryokuteki ni mo, tōji no Bejīta no saikyō-waza de atta.",
        translationFr:
          "« Cette technique qui détruisit aisément C-19 peut être considérée comme la version Super Saiyan Vegeta du Canon Garric. Tendue d'une seule main, sa sphère de ki condensé inflige des dégâts colossaux sur un périmètre précis plutôt qu'une large zone. C'était alors la technique la plus puissante de Vegeta. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 167 · Daizenshuu 7, p. 153",
        sourceHref: "/wiki/databooks/19#planche-167",
      },
      {
        key: "bb-anime-dbz129",
        title: "Destruction du Cyborg n° 19",
        tier: "anime",
        speaker: "Vegeta — Dragon Ball Z, épisode 129 / DB Kai, ép. 62",
        quoteJa: "とどめだ！！ビッグバンアタック！！",
        romaji: "Todome da!! Biggu Ban Atakku!!",
        translationFr:
          "« Voici le coup de grâce !! Big Bang Attack !! » — Vegeta anéantit C-19 après lui avoir arraché ses bras absorbeurs d'énergie.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 129 · Manga Tome 29, chap. 344",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["technique-du-loup", "roga-fufuken"],
    ids: [166],
    jaHeadwords: ["狼牙風風拳"],
    searchTerms: ["狼牙風風拳", "Technique du loup", "Rōga Fūfūken", "Roga Fufu Ken"],
    school: "Style personnel de Yamcha (ヤムチャ)",
    segClassification: "Technique martiale — Type enchaînement (体術技 2 複合型)",
    segCategory: "martial-combo",
    mechanics:
      "Art martial mis au point par Yamcha lorsqu'il était bandit du désert. Imitant la férocité des crocs d'un loup, il privilégie la vitesse et la cadence des coups pour submerger l'adversaire avant une double frappe chargée de ki.",
    execution:
      "Enchaînement fulgurant de coups de poing et de coups de pied (estimé à 5 coups/seconde par le Super Exciting Guide, puis porté à 10 coups/seconde avec le Néo-Rōga Fūfūken), conclu par un impact des deux paumes.",
    strengthsAndLimits:
      "Ne laisse aucune ouverture pour contre-attaquer face à un adversaire de niveau proche (elle met brièvement Son Goku K.-O. lors de leur première rencontre). Sa puissance par coup isolé reste cependant modeste face aux combattants d'élite.",
    notableVariants: ["Néo-technique du loup (新狼牙風風拳 — 10 coups/seconde estimés)"],
    variantGuideQuotes: [
      {
        key: "var-roga-neo",
        variantName: "Néo-technique du loup",
        variantNameJa: "新狼牙風風拳",
        quoteJa:
          "亀仙人との厳しい修業により、狼牙風風拳がパワーアップ。技の切れやスピードが前にも増して数段鋭くなった。第22回天下一武道会の天津飯との試合で出した技だが、あまり有効ではなかった。",
        translationFr:
          "« Grâce au rude entraînement de Tortue Géniale, la Technique du loup gagna en puissance, devenant nettement plus acérée et rapide (10 coups/seconde estimés dans le *SEG*). » (1re app. : chap. 117)",
        sourceLabel: "Chōzenshū 4, p. 175 · Super Exciting Guide, p. 84",
        sourceHref: "/wiki/databooks/19#planche-175",
      },
    ],
    citations: [
      {
        key: "roga-d7-160",
        title: "Notice officielle — Daizenshuu 7 (技事典)",
        tier: "databook",
        quoteJa:
          "盗賊だったヤムチャが、独自に編み出した拳法。まるで狼のように鋭い牙で相手をかみ殺すような動きをする。パンチとキックを使用し、相手の隙を見て両手から気のこもった一発を相手に打ち込む連続攻撃である。",
        romaji:
          "Tōzoku datta Yamucha ga, dokuji ni amidashita kenpō. Marude ōkami no yō ni surudoi kiba de aite o kamikorosu yō na ugoki o suru.",
        translationFr:
          "« Art martial mis au point par Yamcha lorsqu'il était bandit. Ses mouvements imitent un loup déchirant sa proie de ses crocs : il enchaîne coups de poing et coups de pied avant de guetter une ouverture pour asséner une frappe des deux mains chargée de ki. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 160 · Chōzenshū 4, p. 175",
        sourceHref: "/wiki/databooks/4#planche-160",
      },
      {
        key: "roga-seg-84",
        title: "Cadence officielle — Super Exciting Guide",
        tier: "databook",
        quoteJa:
          "狼牙風風拳を始めとする複合型の技では、スピードを重視!! 狼牙風風拳：1秒間に5発（推定）／新狼牙風風拳：1秒間に10発（推定）。",
        romaji:
          "Rōga Fūfūken o hajime to suru fukugō-gata no waza de wa, supīdo o jūshi!! Rōga Fūfūken: ichibyōkan ni go-hatsu (suitei) / Shin Rōga Fūfūken: ichibyōkan ni jippatsu (suitei).",
        translationFr:
          "« Dans les techniques de type enchaînement comme la Technique du loup, la vitesse prime !! Technique du loup : 5 coups par seconde (estimation) ; Néo-technique du loup : 10 coups par seconde (estimation). »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 84",
        sourceHref: "/wiki/databooks/6#planche-84",
      },
      {
        key: "roga-anime-db5",
        title: "Première confrontation dans le désert",
        tier: "anime",
        speaker: "Yamcha — Dragon Ball, épisode 5",
        quoteJa: "くらえ！オレの必殺技、狼牙風風拳！！",
        romaji: "Kurae! Ore no hissatsuwaza, Rōga Fūfūken!!",
        translationFr:
          "« Encaisse ! Ma technique secrète, la Technique du Loup !! » — Yamcha projette Goku affamé à travers les piliers rocheux du désert.",
        sourceLabel: "Transcription Animé — Dragon Ball, ép. 5 · Manga Tome 1, chap. 8",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["image-remanente", "zanzoken"],
    ids: [171],
    jaHeadwords: ["残像拳"],
    searchTerms: ["残像拳", "Image rémanente", "Zanzōken", "Zanzoken"],
    school: "Arts martiaux de vitesse (Jackie Chun / Tortue Géniale)",
    segClassification: "Technique martiale de vitesse (体術)",
    segCategory: "martial-combo",
    mechanics:
      "Déplacement à très haute vitesse laissant une persistance rétinienne à l'emplacement exact que vient de quitter le combattant, trompant la perception visuelle de l'adversaire pour esquiver ou frapper dans son angle mort.",
    execution:
      "Le pratiquant s'esquive si brusquement que l'œil adverse conserve l'image de sa silhouette immobile. Les maîtres peuvent enchaîner deux, trois ou de multiples images rémanentes simultanées.",
    strengthsAndLimits:
      "Extrêmement efficace dans les tournois classiques où les combattants se fient surtout à la vue (Piccolo bat Krilin au 23e Tenkaichi Budokai sur une feinte d'image rémanente). Devient moins décisive face aux guerriers capables de suivre le ki plutôt que le regard.",
    notableVariants: [
      "Double image rémanente (二重残像拳)",
      "Triple image rémanente (三重残像拳)",
      "Multi-images rémanentes (多重残像拳)",
    ],
    knownCounters: [
      {
        counterName: "Hyōga Senpūkyaku ☆ (豹牙旋風脚)",
        howItWorks:
          "Dans l'animé, Tenron (maître du style du Croc de Panthère) brise l'Image rémanente de Goku en balayant tout l'espace d'un coup de pied tourbillonnant.",
        sourceLabel: "Daizenshuu 7, p. 153 · Chōzenshū 4, p. 168",
        sourceHref: "/wiki/databooks/4#planche-153",
      },
    ],
    variantGuideQuotes: [
      {
        key: "var-zanzo-double",
        variantName: "Double image rémanente",
        variantNameJa: "二重残像拳",
        quoteJa:
          "残像をふたつ出して相手を混乱させる技。相手はひとつの残像を見切っても、ふたつめの残像に引っ掛かり攻撃を仕掛けてくる。そこを狙って攻撃をくらわす。",
        translationFr:
          "« Technique produisant deux images rémanentes pour semer la confusion : même s'il déjoue la première, l'adversaire se laisse prendre par la seconde et attaque à vide. » (1re app. : chap. 48, Jackie Chun)",
        sourceLabel: "Daizenshuu 7, p. 138 · Chōzenshū 4, p. 151",
        sourceHref: "/wiki/databooks/4#planche-138",
      },
      {
        key: "var-zanzo-triple",
        variantName: "Triple image rémanente",
        variantNameJa: "三重残像拳",
        quoteJa:
          "3つの残像を出して相手を翻弄する。第21回天下一武道会の決勝戦で、ジャッキー・チュンは3番目の悟空を攻撃したが、残像だったため真上から攻撃を受けた。",
        translationFr:
          "« Déstabilise l'adversaire avec trois images rémanentes : en finale du 21e Tenkaichi Budokai, Jackie Chun frappa la troisième image et fut attaqué droit d'au-dessus. » (1re app. : chap. 48, Son Goku)",
        sourceLabel: "Chōzenshū 4, p. 151 · Daizenshuu 7, p. 138",
        sourceHref: "/wiki/databooks/19#planche-151",
      },
      {
        key: "var-zanzo-multi",
        variantName: "Images rémanentes multiples",
        variantNameJa: "多重残像拳",
        quoteJa:
          "相手を取り囲むように残像を出し、どこから攻撃を仕掛けるのか相手に悟られないようにする。第22回天下一武道会の天津飯戦において使用された。",
        translationFr:
          "« Fait apparaître des images rémanentes tout autour de l'adversaire afin qu'il ne puisse deviner d'où viendra l'attaque (contre Tenshinhan au 22e Tenkaichi Budokai). » (1re app. : chap. 123)",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 151",
        sourceHref: "/wiki/databooks/19#planche-151",
      },
    ],
    citations: [
      {
        key: "zanzo-d7-138",
        title: "Notice officielle — Daizenshuu 7 (技事典)",
        tier: "databook",
        quoteJa:
          "第21回天下一武道会で、ジャッキー・チュンが出した技。素早く動くことにより残像を残し、相手の攻撃を攪乱するための技である。悟空は、かめはめ波同様、この技をひと目見ただけで、修得することができた。",
        romaji:
          "Dai nijūikkai Tenkaichi Budōkai de, Jakkī Chun ga dashita waza. Subayaku ugoku koto ni yori zanzō o nokoshi, aite no kōgeki o kakuran suru tame no waza de aru.",
        translationFr:
          "« Technique exécutée par Jackie Chun au 21e Tenkaichi Budokai. Elle consiste à se déplacer si vite qu'on laisse une image rémanente perturbant les attaques adverses. Comme pour le Kamehameha, Son Goku la maîtrisa au premier regard. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 138 · Chōzenshū 4, p. 151",
        sourceHref: "/wiki/databooks/4#planche-138",
      },
      {
        key: "zanzo-anime-db26",
        title: "Duel d'images rémanentes en finale du 21e Tenkaichi Budokai",
        tier: "anime",
        speaker: "Jackie Chun — Dragon Ball, épisode 26",
        quoteJa: "残像拳じゃ！わしの動きが速すぎて、お前の目に残像だけが残っておるんじゃ！",
        romaji:
          "Zanzōken ja! Washi no ugoki ga hayasugite, omae no me ni zanzō dake ga nokotte orun ja!",
        translationFr:
          "« C'est l'Image rémanente ! Mes mouvements sont si rapides que seule mon image persistante reste imprimée dans tes yeux ! »",
        sourceLabel: "Transcription Animé — Dragon Ball, ép. 26 · Manga Tome 4, chap. 43–48",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["sokidan"],
    ids: [567],
    jaHeadwords: ["操気弾", "繰気弾"],
    searchTerms: ["操気弾", "繰気弾", "Sokidan", "Sōkidan"],
    school: "Création originale de Yamcha (ヤムチャ)",
    segClassification: "Technique de ki — Type guidé manuel (気功技 4 誘導型)",
    segCategory: "ki-guided",
    mechanics:
      "Technique personnelle la plus aboutie de Yamcha, présentée au 23e Tenkaichi Budokai face à Shen (Kami-sama). Il crée une sphère de ki dense qu'il pilote à distance par gestes des doigts, même après l'avoir fait plonger sous terre pour surprendre la cible par-dessous.",
    execution:
      "Yamcha forme la boule de ki dans sa paume, la lance, puis dirige sa trajectoire et sa vitesse à l'aide de l'index et du majeur joints, à la manière d'une télécommande.",
    strengthsAndLimits:
      "Offre une liberté de trajectoire et de feinte remarquable (parvenant même à surprendre et toucher Kami-sama dans le corps de Shen), mais demande une concentration continue de l'utilisateur pour piloter la sphère.",
    citations: [
      {
        key: "sokidan-c4-158",
        title: "Notice officielle — Chōzenshū 4 (技事典)",
        tier: "databook",
        quoteJa:
          "第23回天下一武道会でヤムチャが使った技。一応ヤムチャの技では最強。まず、手の平に気の球を集め、それを相手に向かって投げる。その後、中指と人差し指を合わせた手で、気の球を操る技である。いったん地面に潜らせた後も、継続して操作可能である。",
        romaji:
          "Dai nijūsan-kai Tenkaichi Budōkai de Yamucha ga tsukatta waza. Ichiō Yamucha no waza de wa saikyō… Ittan jimen ni moguraseta ato mo, keizoku shite sōsa kanō de aru.",
        translationFr:
          "« Technique utilisée par Yamcha au 23e Tenkaichi Budokai et en principe son attaque la plus puissante. Il lance une sphère de ki depuis sa paume puis la dirige en joignant le majeur et l'index ; il peut continuer à la guider même après l'avoir fait plonger sous terre. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 158 · Super Exciting Guide, p. 78",
        sourceHref: "/wiki/databooks/19#planche-158",
      },
      {
        key: "sokidan-anime-db138",
        title: "Présentation du Sōkidan face à Shen",
        tier: "anime",
        speaker: "Yamcha — Dragon Ball, épisode 138",
        quoteJa: "この操気弾は、オレの意のままにどこまでも追いかけていくんだ！！",
        romaji: "Kono Sōkidan wa, ore no i no mama ni doko made mo oikakete ikun da!!",
        translationFr:
          "« Ce Sōkidan te poursuivra partout selon ma seule volonté !! » — Yamcha démontre son contrôle total en faisant jaillir la sphère depuis le sol sous les pieds de Shen.",
        sourceLabel: "Transcription Animé — Dragon Ball, ép. 138 · Manga Tome 15, chap. 175",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["super-fantomes-kamikazes", "super-ghost-kamikaze-attack"],
    ids: [596],
    jaHeadwords: ["スーパーゴーストカミカゼアタック"],
    searchTerms: [
      "スーパーゴーストカミカゼアタック",
      "Super fantômes kamikazes",
      "Ghost Kamikaze",
      "Fantômes kamikazes",
    ],
    school: "Création originale de Gotenks (Salle de l'Esprit et du Temps)",
    segClassification: "Technique de ki — Type guidé à volonté propre (気功技 4 誘導型)",
    segCategory: "ki-guided",
    mechanics:
      "Technique originale imaginée par Gotenks dans la Salle de l'Esprit et du Temps. En soufflant du ki ectoplasmique par la bouche, il engendre des doubles fantomatiques dotés de leur propre personnalité et capables d'exploser violemment au moindre contact physique.",
    execution:
      "Gotenks crache un ou jusqu'à dix fantômes blancs à son effigie, leur donne des consignes tactiques et les envoie percuter l'adversaire (qui ne peut pas les toucher sans déclencher leur détonation).",
    strengthsAndLimits:
      "Puissance explosive et imprévisibilité exceptionnelles qui surprennent même Piccolo et infligent de graves dégâts à Super Boo. Limite comique mais réelle : les fantômes ayant une volonté propre, ils peuvent se distraire ou se toucher entre eux et exploser prématurément.",
    notableVariants: ["Attaque groupée des 10 fantômes (オバケまとめて10人フィニッシュ)"],
    variantGuideQuotes: [
      {
        key: "var-ghost-10",
        variantName: "Attaque groupée des 10 fantômes",
        variantNameJa: "オバケまとめて10人フィニッシュ",
        quoteJa:
          "スーパーゴーストカミカゼアタックの強化バージョン。オバケを10人出し、連続で敵に攻撃をしかける技。もとの技と同様、それぞれの気が意思を持っている。結果、技にひっかかったブウは、こっぱみじんに砕け散った。",
        translationFr:
          "« Version renforcée créant dix fantômes dotés chacun de sa propre volonté pour attaquer en chaîne : Majin Boo (Mal) tomba dans le piège et fut réduit en miettes avant de se régénérer. » (1re app. : chap. 491)",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 155",
        sourceHref: "/wiki/databooks/19#planche-155",
      },
    ],
    citations: [
      {
        key: "ghost-c4-155",
        title: "Notice officielle — Chōzenshū 4 (技事典)",
        tier: "databook",
        quoteJa:
          "精神と時の部屋の修業により身につけた攻撃技。口からエクトプラズム状の気を吐き出し、ゴテンクス本人の分身を作る。この気は自分で意思を持っており、またゴテンクスの命令に従って自由自在に動く。ゴテンクスの子供らしい発想から作り上げられたものだが、その威力、実戦性ともにかなり高水準な技と言える。",
        romaji:
          "Seishin to Toki no Heya no shugyō ni yori mi ni tsuketa kōgeki-waza. Kuchi kara ekutopurazumu-jō no ki o hakidashi, Gotenkusu honnin no bunshin o tsukuru.",
        translationFr:
          "« Technique offensive acquise dans la Salle de l'Esprit et du Temps. Gotenks crache du ki ectoplasmique formant des doubles dotés de leur propre volonté qui agissent selon ses ordres. Née d'une imagination enfantine, elle affiche un niveau remarquable tant en puissance qu'en efficacité au combat. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 155 · Super Exciting Guide, p. 78",
        sourceHref: "/wiki/databooks/19#planche-155",
      },
      {
        key: "ghost-anime-dbz259",
        title: "Démonstration dans la Salle de l'Esprit et du Temps",
        tier: "anime",
        speaker: "Gotenks — Dragon Ball Z, épisode 259 / DB Kai, ép. 136",
        quoteJa:
          "スーパーゴーストカミカゼアタック！！こいつらはちょっとでも触れたら大爆発するんだぜ！",
        romaji:
          "Sūpā Gōsuto Kamikaze Atakku!! Koitsura wa chotto de mo furetara daibakuhatsu surun da ze!",
        translationFr:
          "« Super Fantômes Kamikazes !! Au moindre contact, ces gars-là provoquent une gigantesque explosion ! »",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 259 · Manga Tome 41, chap. 490",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["echange-des-corps", "body-change"],
    ids: [580],
    jaHeadwords: ["ボディチェンジ"],
    searchTerms: ["ボディチェンジ", "Échange des corps", "Body Change"],
    school: "Commando Ginyū (Capitaine Ginyū)",
    segClassification: "Technique spéciale (特殊)",
    segCategory: "special",
    mechanics:
      "Capacité unique du Capitaine Ginyū permettant d'échanger définitivement son corps et sa conscience avec ceux d'un adversaire plus puissant. Il se blesse souvent volontairement juste avant afin de léguer à sa victime un corps affaibli.",
    execution:
      "En écartant les bras et en criant « Change !! », Ginyū émet un faisceau lumineux éblouissant qui transfère sa sphère de conscience dans la bouche de sa cible tout en aspirant la conscience adverse.",
    strengthsAndLimits:
      "Permet de neutraliser un adversaire supérieur sans le vaincre physiquement. Toutefois, le rayon peut être intercepté par un tiers (comme la grenouille lancée par Goku sur Namek), et le nouveau corps demande un temps d'adaptation durant lequel Ginyū ne parvient pas à exploiter le véritable ki de Goku (plafonné à 23 000 unités). L'anime précise aussi que la technique échoue si l'utilisateur ne peut pas articuler le mot « Change ».",
    citations: [
      {
        key: "body-c4-172",
        title: "Mécanisme et condition vocale — Chōzenshū 4 & Daizenshuu 7",
        tier: "databook",
        quoteJa:
          "「チェンジ!!」と叫び、全身から相手に向けてまばゆい光を放つ。この光におおわれた相手は、技をかけた者の口から体内に取り込まれ、体が入れ替わってしまう。入れ替わった体は馴染むまでに多少時間がかかり、その間パワーを自由にコントロールできない。『ア』カエル語で「チェンジ」と叫んでも使えないらしい。",
        romaji:
          "« Chenji!! » to sakebi, zenshin kara aite ni mukete mabayui hikari o hanatsu… Irekawatta karada wa najimu made ni tashō jikan ga kakari, sono aida pawā o jiyū ni kontorōru dekinai.",
        translationFr:
          "« En criant « Change !! », l'utilisateur projette une lumière éblouissante qui échange les corps et les consciences. Il faut du temps pour s'adapter au nouveau corps, durant lequel la puissance ne peut être contrôlée librement. [Anime] Il semble impossible d'activer la technique en criant « Change » en langage de grenouille. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 172 · Daizenshuu 7, p. 156",
        sourceHref: "/wiki/databooks/19#planche-172",
      },
      {
        key: "body-anime-dbz70",
        title: "Échange de corps sur Namek",
        tier: "anime",
        speaker: "Capitaine Ginyū — Dragon Ball Z, épisode 70 / DB Kai, ép. 33",
        quoteJa: "もらったぞ、その素晴らしい体！！チェンジ――っ！！",
        romaji: "Moratta zo, sono subarashii karada!! Chenji!!",
        translationFr:
          "« Je prends ce corps merveilleux !! Change !! » — Ginyū s'empare du corps de Son Goku après s'être transpercé la poitrine.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 70 · Manga Tome 24, chap. 286",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["mafuba"],
    jaHeadwords: ["魔封波"],
    searchTerms: ["魔封波", "Mafuba", "Mafūba"],
    school: "Art secret de Maître Mutaito (武泰斗)",
    segClassification: "Technique spéciale de scellement (特殊)",
    segCategory: "special",
    mechanics:
      "Art secret mis au point par Maître Mutaito (le maître de Tortue Géniale et du Maître des Grues) pour sceller le Roi démon Piccolo. En libérant la totalité de son énergie vitale par les deux mains, l'utilisateur crée un violent tourbillon énergétique qui emporte la cible et l'enferme dans un récipient hermétique muni d'un talisman.",
    execution:
      "L'utilisateur pose un récipient ouvert (autocuiseur, fiole, jarre) muni de son talisman de scellement, puis projette ses deux mains en spirale pour aspirer l'adversaire dans le vortex et refermer le couvercle.",
    strengthsAndLimits:
      "Capable d'enfermer un adversaire immensément supérieur (y compris un immortel ou un démon), mais les databooks soulignent qu'un humain ordinaire y laisse la vie (Mutaito et Tortue Géniale meurent en l'exécutant). De plus, un maître averti peut la retourner contre son lanceur via le Mafūba-gaeshi.",
    knownCounters: [
      {
        counterName: "Mafūba-gaeshi (魔封波返し)",
        howItWorks:
          "Piccolo inverse le flux du tourbillon lancé par Kami-sama au 23e Tenkaichi Budokai pour enfermer le Tout-Puissant lui-même dans la fiole.",
        sourceLabel: "Daizenshuu 7, p. 120 · Manga Tome 16",
        sourceHref: "/wiki/databooks/4#planche-120",
      },
      {
        counterName: "Oubli du talisman ou bris du récipient",
        howItWorks:
          "Sans récipient intact ou sans talisman de scellement, la cible s'échappe immédiatement (comme Zamasu dans Dragon Ball Super ou la tentative ratée de Tortue Géniale).",
        sourceLabel: "Daizenshuu 7, p. 158 · DBS ép. 62–64",
        sourceHref: "/wiki/databooks/4#planche-158",
      },
    ],
    variantGuideQuotes: [
      {
        key: "var-mafuba-counter",
        variantName: "Contre-Mafūba",
        variantNameJa: "魔封波がえし",
        quoteJa:
          "相手の魔封波より強大な魔封波で、相手を封じ込める技。第23回天下一武道会でピッコロを封じ込めようとした神を、逆にお札を張った小瓶に封じ込めた。",
        translationFr:
          "« Technique consistant à retourner un Mafūba plus puissant pour sceller l'adversaire : au 23e Tenkaichi Budokai, Piccolo enferma à son tour le Tout-Puissant dans la fiole scellée. » (1re app. : chap. 181)",
        sourceLabel: "Chōzenshū 4, p. 173 · Daizenshuu 7, p. 158",
        sourceHref: "/wiki/databooks/19#planche-173",
      },
    ],
    citations: [
      {
        key: "mafuba-d7-158",
        title: "Notice officielle — Daizenshuu 7 & Chōzenshū 4",
        tier: "databook",
        quoteJa:
          "悪の権化ピッコロ大魔王を封じ込めるために亀仙人の師匠である武泰斗が繰り出した秘術。全生命エネルギーを両手から放ち、強烈な渦状の風を起こして相手を巻き込み、そのままお札の張られた密閉できる容器に封じ込める。この秘術を使った場合、普通の人間ならば息絶えてしまう。",
        romaji:
          "Aku no gonge Pikkoro Daimaō o fūjikomeru tame ni Kame Sennin no shishō de aru Mutaito ga kuridashita hijutsu… Kono hijutsu o tsukatta baai, futsū no ningen naraba ikitaete shimau.",
        translationFr:
          "« Art secret exécuté par Mutaito, maître de Tortue Géniale, pour sceller le Roi démon Piccolo. Il libère toute son énergie vitale des deux mains, génère un violent tourbillon qui emporte l'ennemi et l'enferme dans un récipient hermétique muni d'un talisman. Un humain ordinaire en meurt. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 158 · Chōzenshū 4, p. 173",
        sourceHref: "/wiki/databooks/4#planche-158",
      },
      {
        key: "mafuba-anime-db110",
        title: "Sacrifice de Tortue Géniale face à Piccolo Daimaō",
        tier: "anime",
        speaker: "Tortue Géniale — Dragon Ball, épisode 110",
        quoteJa: "さらばじゃ… わしの命と引き換えに、今度こそ封印してやる！魔封波――っ！！",
        romaji: "Saraba ja… Washi no inochi to hikikae ni, kondo koso fūin shite yaru! Mafūba!!",
        translationFr:
          "« Adieu… Au prix de ma vie, je vais te sceller pour de bon cette fois ! Mafūba !! »",
        sourceLabel: "Transcription Animé — Dragon Ball, ép. 110 · Manga Tome 12, chap. 146",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["danse-de-l-air", "bukujutsu", "bukuujutsu"],
    jaHeadwords: ["舞空術"],
    searchTerms: ["舞空術", "Danse de l'air", "Bukūjutsu", "Bukujutsu"],
    school: "École de la Grue (Tsuru-sen-ryū · 鶴仙流)",
    segClassification: "Technique de ki — Type déplacement (気功技 8 移動型)",
    segCategory: "ki-movement",
    mechanics:
      "Arcane originel de l'École de la Grue permettant de léviter et de voler librement dans les airs en émettant du ki depuis l'ensemble du corps comme force de propulsion.",
    execution:
      "Le pratiquant libère un flux régulier de ki autour de son corps pour compenser la gravité et se propulser dans la direction souhaitée. Videl l'apprend en quelques jours sous la direction de Son Gohan.",
    strengthsAndLimits:
      "Bien qu'initialement secrète et réservée à Tenshinhan et Chaozu, le Super Exciting Guide confirme que quiconque maîtrise le maniement du ki peut l'assimiler. La vitesse de vol et l'endurance en l'air dépendent directement de la réserve de ki.",
    citations: [
      {
        key: "buku-seg-82",
        title: "Notice officielle — Super Exciting Guide (Type déplacement)",
        tier: "databook",
        quoteJa:
          "全身から気を放出し推進力にして空を飛ぶ。鶴仙流の技だが、気の使い方をマスターした者なら、誰でも使えるぞ!!",
        romaji:
          "Zenshin kara ki o hōshutsu shi suishinryoku ni shite sora o tobu. Tsuru-sen-ryū no waza da ga, ki no tsukaikata o masutā shita mono nara, dare demo tsukaeru zo!!",
        translationFr:
          "« Émet du ki depuis tout le corps pour s'en servir comme force de propulsion et voler dans le ciel. C'est une technique de l'École de la Grue, mais quiconque maîtrise le maniement du ki peut l'utiliser !! »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 82",
        sourceHref: "/wiki/databooks/6#planche-82",
      },
      {
        key: "buku-anime-dbz206",
        title: "Enseignement du contrôle du ki à Videl",
        tier: "anime",
        speaker: "Son Gohan à Videl — Dragon Ball Z, épisode 206 / DB Kai, ép. 102",
        quoteJa: "気を体の中から外へ押し出すイメージで… そう、少しずつ浮かんでくるよ！",
        romaji:
          "Ki o karada no naka kara soto e oshidasu imēji de… Sō, sukoshizutsu ukande kuru yo!",
        translationFr:
          "« Imagine que tu pousses ton ki de l'intérieur de ton corps vers l'extérieur… Voilà, tu commences peu à peu à t'élever ! »",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 206 · Manga Tome 36, chap. 427",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["explosion-finale", "final-explosion", "ultime-technique-finale"],
    jaHeadwords: ["最終最後の技"],
    searchTerms: ["最終最後の技", "Explosion finale", "Final Explosion"],
    school: "Lignée Royale Saiyan (Majin Vegeta)",
    segClassification: "Technique de ki — Type kiai / Autodestruction (気功技 2 気合い型)",
    segCategory: "ki-kiai",
    mechanics:
      "Technique suicide ultime déclenchée par Vegeta devenu Prince de la destruction afin d'anéantir Majin Boo jusqu'à la dernière cellule. Il fait exploser la totalité de son ki interne en une déflagration sphérique qui creuse un cratère d'un kilomètre de diamètre.",
    execution:
      "Vegeta rassemble tout son ki dans son corps, fait ses adieux à Trunks, Bulma et Kakarot, puis relâche toute son énergie vitale en un dôme de lumière aveuglante qui consume entièrement son propre corps.",
    strengthsAndLimits:
      "Dégage une puissance destructrice colossale qui affecte la Terre elle-même et pulvérise le corps de Majin Boo, mais réduit l'utilisateur en cendres pétrifiées (dans *Dragon Ball Super*, Vegeta Super Saiyan Blue Évolué parvient toutefois à y survivre face à Toppo grâce à sa réserve de ki divin).",
    citations: [
      {
        key: "fexp-c4-150",
        title: "Notice officielle — Chōzenshū 4 (技事典)",
        tier: "databook",
        quoteJa:
          "破壊王子と化したベジータが、命と引き替えに魔人ブウを倒すために出した。体内のすべての気を爆発させて相手を巻き込む究極の自爆技。使用者を中心に、直径1キロにわたりクレーター状のくぼみができるなど、地球そのものに影響を与えるほど恐ろしい破壊力だった。",
        romaji:
          "Hakai Ōji to kashita Bejīta ga, inochi to hikikae ni Majin Bū o taosu tame ni dashita. Tainai no subete no ki o bakuhatsu sasete aite o makikomu kyūkyoku no jibaku-waza.",
        translationFr:
          "« Technique lancée par Vegeta devenu Prince de la destruction pour vaincre Majin Boo au prix de sa vie. Une attaque suicide ultime faisant exploser tout son ki interne, creusant un cratère d'un kilomètre de diamètre centré sur lui. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 150 · Super Exciting Guide, p. 76",
        sourceHref: "/wiki/databooks/19#planche-150",
      },
      {
        key: "fexp-anime-dbz237",
        title: "Adieux de Vegeta avant l'Explosion Finale",
        tier: "anime",
        speaker: "Vegeta — Dragon Ball Z, épisode 237 / DB Kai, ép. 122",
        quoteJa: "さらばだ… ブルマ… トランクス… そして… カカロット！",
        romaji: "Saraba da… Buruma… Torankusu… Soshite… Kakarotto!",
        translationFr:
          "« Adieu… Bulma… Trunks… Et toi aussi… Kakarot ! » — Dernières paroles de Vegeta avant de libérer toute son énergie contre Majin Boo.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 237 · Manga Tome 39, chap. 467",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["bankoku-bikkuri-sho", "bankoku-bikkuri-shou"],
    jaHeadwords: ["萬國驚天掌"],
    searchTerms: ["萬國驚天掌", "Bankoku Bikkuri Sho"],
    school: "École Tortue (Jackie Chun / Tortue Géniale)",
    segClassification: "Technique de ki — Type basique électrique (気功技 1 基本型)",
    segCategory: "ki-basic",
    mechanics:
      "Technique secrète de Tortue Géniale (sous l'identité de Jackie Chun) accumulant le courant électrique naturel du corps avec son ki pour piéger l'adversaire dans un champ haute tension qui l'immobilise en lévitation.",
    execution:
      "Jackie Chun tend ses deux mains vers sa cible pour projeter des décharges électriques continues qui soulèvent et paralysent l'adversaire jusqu'à l'abandon.",
    strengthsAndLimits:
      "Neutralise complètement Goku enfant au 21e Tenkaichi Budokai jusqu'à ce que la pleine lune déclenche sa transformation en Oozaru, brisant l'emprise.",
    citations: [
      {
        key: "bankoku-seg-75",
        title: "Notice officielle — Super Exciting Guide",
        tier: "databook",
        quoteJa:
          "体に流れる電流を気とともに手に集積し、敵に放つ!! 電気ショックで、敵を身動き不能に。",
        romaji:
          "Karada ni nagareru denryū o ki to tomo ni te ni shūseki shi, teki ni hanatsu!! Denki shokku de, teki o miugoki funō ni.",
        translationFr:
          "« Il accumule dans ses mains le courant électrique qui parcourt son corps avec son ki et le projette sur l'ennemi !! Le choc électrique rend l'adversaire totalement incapable de bouger. »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 75",
        sourceHref: "/wiki/databooks/6#planche-75",
      },
      {
        key: "bankoku-anime-db27",
        title: "Déclenchement en finale du 21e Tenkaichi Budokai",
        tier: "anime",
        speaker: "Jackie Chun — Dragon Ball, épisode 27",
        quoteJa: "この萬國驚天掌を受けた者は、降参するまで絶対に逃れられんぞ！",
        romaji:
          "Kono Bankoku Bikkuri Shō o uketa mono wa, kōsan suru made zettai ni nogareraren zo!",
        translationFr:
          "« Quiconque subit ce Bankoku Bikkuri Shō ne peut absolument pas s'en échapper avant d'avoir déclaré forfait ! »",
        sourceLabel: "Transcription Animé — Dragon Ball, ép. 27 · Manga Tome 4, chap. 50",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["shiyoken", "technique-des-quatre-bras"],
    jaHeadwords: ["四妖拳"],
    searchTerms: ["四妖拳", "Shiyōken", "Shiyoken", "Technique des quatre bras"],
    school: "École de la Grue (Tenshinhan)",
    segClassification: "Technique martiale — Type enchaînement (体術技 2 複合型)",
    segCategory: "martial-combo",
    mechanics:
      "Technique corporelle unique de Tenshinhan faisant pousser deux bras supplémentaires dans son dos, lui permettant de bloquer les membres adverses tout en enchaînant les frappes simultanément.",
    execution:
      "Tenshinhan concentre son énergie dans ses omoplates pour faire émerger deux bras parfaitement fonctionnels, multipliant sa cadence de coups et sa portée de saisie.",
    strengthsAndLimits:
      "Offre un avantage écrasant au corps-à-corps classique (forçant Goku à improviser la Technique des Huit Bras par pure vitesse pour parer ses frappes au 22e Tenkaichi Budokai).",
    citations: [
      {
        key: "shiyoken-seg-84",
        title: "Notice officielle — Super Exciting Guide",
        tier: "databook",
        quoteJa: "背中から新たなる腕を生やし、4本の腕で相手を捕まえたり、乱打したりする!!",
        romaji:
          "Senaka kara arata naru ude o hayashi, yonhon no ude de aite o tsukamaetari, randa shitari suru!!",
        translationFr:
          "« Fait pousser de nouveaux bras dans son dos afin d'attraper l'adversaire ou de le rouer de coups avec quatre bras !! »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 84",
        sourceHref: "/wiki/databooks/6#planche-84",
      },
      {
        key: "shiyoken-anime-db98",
        title: "Révélation face à Son Goku en finale",
        tier: "anime",
        speaker: "Tenshinhan — Dragon Ball, épisode 98",
        quoteJa: "見ろ、これが四妖拳だ！腕が4本あればお前の動きなど完全に封じられる！",
        romaji:
          "Miro, kore ga Shiyōken da! Ude ga yonhon areba omae no ugoki nado kanzen ni fūjirareru!",
        translationFr:
          "« Regarde, voici le Shiyōken ! Avec quatre bras, je peux verrouiller complètement tes mouvements ! »",
        sourceLabel: "Transcription Animé — Dragon Ball, ép. 98 · Manga Tome 11, chap. 122",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["beignets-galactiques", "galactica-donut", "galactic-donut"],
    ids: [260],
    jaHeadwords: ["ギャラクティカドーナツ"],
    searchTerms: ["ギャラクティカドーナツ", "Beignets galactiques", "Galactica Donut"],
    school: "Création originale de Gotenks (Fusion)",
    segClassification: "Technique de ki — Type métamorphose (気功技 3 変化型)",
    segCategory: "ki-morph",
    mechanics:
      "Technique de façonnage du ki mise au point par Gotenks. En traçant un cercle dans les airs avec son doigt, il crée un anneau de ki extensible qui se referme autour de l'adversaire pour l'immobiliser.",
    execution:
      "Gotenks dessine un anneau lumineux du bout du doigt, le projette autour de la cible puis resserre le cercle ; en version rafale (*Renzoku Super Donut*), il enferme Majin Boo dans une sphère pour enchaîner sur l'Ultra Boo Boo Volleyball.",
    strengthsAndLimits:
      "Très efficace pour entraver temporairement un adversaire puissant ou préparer une attaque combinée, mais un combattant très supérieur peut déchirer l'anneau par la force brute (comme Son Goku face aux anneaux de Boo-Gotenks).",
    variantGuideQuotes: [
      {
        key: "var-donut-continuous",
        variantName: "Super Donuts en rafale",
        variantNameJa: "連続スーパードーナツ",
        quoteJa:
          "ギャラクティカドーナツを連続して発射する技。ゴテンクスはこの技で、魔人ブウ（悪）が入った気の輪をギュッと縮め、バレーボールくらいの大きさにして、激突ウルトラブウブウバレーボールへと技をつなげた。",
        translationFr:
          "« Technique tirant des Galactica Donuts en rafale : Gotenks resserra l'anneau enfermant Majin Boo jusqu'à la taille d'un ballon de volley pour enchaîner sur l'Ultra Boo Boo Volleyball. » (1re app. : chap. 494)",
        sourceLabel: "Chōzenshū 4, p. 146 · Daizenshuu 7, p. 160",
        sourceHref: "/wiki/databooks/19#planche-146",
      },
    ],
    citations: [
      {
        key: "donut-seg-77",
        title: "Notice officielle — Super Exciting Guide (Type métamorphose)",
        tier: "databook",
        quoteJa: "空中に指で円を描いて、気のドーナツを作成!!相手を縛る効果がある。",
        romaji:
          "Kūchū ni yubi de en o egaite, ki no dōnatsu o sakusei!! Aite o shibaru kōka ga aru.",
        translationFr:
          "« Il trace un cercle dans les airs avec son doigt pour créer un anneau de ki !! Il a pour effet d'entraver l'adversaire. »",
        sourceLabel: "Super Exciting Guide — Character Volume, p. 77 · Daizenshuu 7, p. 160",
        sourceHref: "/wiki/databooks/6#planche-77",
      },
      {
        key: "donut-anime-dbz259",
        title: "Piège tendu à Super Boo",
        tier: "anime",
        speaker: "Gotenks — Dragon Ball Z, épisode 259 / DB Kai, ép. 136",
        quoteJa: "ギャラクティカドーナツ！！さあ、これでもう動けないぞ！",
        romaji: "Gyarakutika Dōnatsu!! Sā, kore de mō ugokenai zo!",
        translationFr: "« Galactica Donut !! Allez, maintenant tu ne peux plus bouger ! »",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 259 · Manga Tome 41, chap. 490",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["jan-ken", "janken", "pierre-feuille-ciseaux"],
    jaHeadwords: ["ジャン拳"],
    searchTerms: ["ジャン拳", "Jan-Ken", "Janken"],
    school: "École Tortue / Grand-père Son Gohan",
    segClassification: "Technique martiale de frappe (打撃)",
    segCategory: "martial-combo",
    mechanics:
      "L'une des toutes premières techniques spéciales de Son Goku enfant, héritée de son grand-père Son Gohan et issue de l'École Tortue. Elle décline les trois gestes du jeu Pierre-Feuille-Ciseaux en trois coups complémentaires : Pierre (poing), Ciseaux (attaque aux yeux), Papier (paume ouverte).",
    execution:
      "Goku annonce son coup à voix haute — parfois en feintant volontairement (annoncer Pierre tout en frappant avec Papier) — pour déstabiliser son adversaire au corps-à-corps.",
    strengthsAndLimits:
      "Polyvalente et rusée face aux adversaires du début de Dragon Ball (Yamcha, soldats du Ruban Rouge), mais progressivement abandonnée par Goku à mesure que sa maîtrise du Kamehameha et du ki progresse.",
    citations: [
      {
        key: "janken-d7-140",
        title: "Notice officielle — Daizenshuu 7 (技事典)",
        tier: "databook",
        quoteJa:
          "かめはめ波を身に付ける前の悟空にとって数少ない必殺技。グーはパンチ、チョキは目つぶし、パーは平手打ちで、それぞれを独立して使うことも、連続して使う場合もある。亀仙人、孫悟飯じいちゃんから受け継がれたれっきとした亀仙流の技だが、悟空がかめはめ波を習熟するにつれ、次第に使われなくなった。",
        romaji:
          "Kamehameha o mi ni tsukeru mae no Gokū ni totte kazusukunai hissatsuwaza. Gū wa panchi, choki wa metsubushi, pā wa hirateuchi…",
        translationFr:
          "« L'une des rares techniques spéciales de Goku avant qu'il ne maîtrise le Kamehameha : Pierre est un coup de poing, Ciseaux une attaque aux yeux et Papier une gifle. Véritable technique de l'École Tortue héritée de son grand-père Son Gohan, il cessa peu à peu de l'utiliser en perfectionnant le Kamehameha. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 140",
        sourceHref: "/wiki/databooks/4#planche-140",
      },
      {
        key: "janken-anime-db3",
        title: "Première exécution dans Dragon Ball",
        tier: "anime",
        speaker: "Son Goku — Dragon Ball, épisode 3",
        quoteJa: "ジャン・ケン・グー！！",
        romaji: "Jan-Ken-Gū!!",
        translationFr:
          "« Pierre-Feuille-Ciseaux… Pierre !! » — Goku terrasse l'ours bandit d'un coup de poing direct.",
        sourceLabel: "Transcription Animé — Dragon Ball, ép. 3 · Manga Tome 1, chap. 3",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["kai-kai", "kaikai"],
    jaHeadwords: ["カイカイ"],
    searchTerms: ["カイカイ", "Kai Kai", "Kai-Kai"],
    school: "Divinités Kaïōshin (Kibito & Kaïōshin de l'Est)",
    segClassification: "Capacité de déplacement divin (能力 · 移動)",
    segCategory: "ki-movement",
    mechanics:
      "Capacité de téléportation instantanée propre à Kibito (puis Kibitoshin), supérieure à la Téléportation de Yardrat : elle permet de se déplacer n'importe où dans l'univers sans avoir besoin de verrouiller le ki d'une personne sur place.",
    execution:
      "L'utilisateur prononce « Kai Kai » en touchant éventuellement les personnes qu'il souhaite emmener, et réapparaît instantanément sur la planète ou le plan cosmique visé.",
    strengthsAndLimits:
      "Permet d'évacuer Goku, Vegeta, Dende et Mr. Satan de la Terre au moment où Kid Buu la fait exploser (chap. 508), ainsi que de voyager librement entre le Kaiōshinkai et le monde des mortels.",
    citations: [
      {
        key: "kaikai-d7-125",
        title: "Notice officielle — Daizenshuu 7 (技事典)",
        tier: "databook",
        quoteJa:
          "全宇宙のどこにでも一瞬にして移動することができる能力。使う者だけでなく、他の者を一緒に連れて行くことも可能。界王神は魔人ブウ（純粋）が放った地球崩壊の一撃から悟空達を逃がすために使用、地球と界王神星を行き来した。",
        romaji:
          "Zen-uchū no doko ni demo isshun ni shite idō suru koto ga dekiru nōryoku. Tsukau mono dake de naku, hoka no mono o issho ni tsurete iku koto mo kanō.",
        translationFr:
          "« Capacité permettant de se déplacer instantanément n'importe où dans l'univers, seul ou accompagné. Kaïōshin s'en servit pour évacuer Son Goku et ses compagnons face à l'attaque destructrice de la Terre lancée par Majin Boo (Pur). »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 125",
        sourceHref: "/wiki/databooks/4#planche-125",
      },
      {
        key: "kaikai-anime-dbz278",
        title: "Sauvetage in extremis avant l'explosion de la Terre",
        tier: "anime",
        speaker: "Kibitoshin — Dragon Ball Z, épisode 278 / DB Kai, ép. 152",
        quoteJa: "間に合った！！カイカイ！！",
        romaji: "Maniatta!! Kai Kai!!",
        translationFr:
          "« Juste à temps !! Kai Kai !! » — Kibitoshin téléporte Goku et Vegeta sur le Kaiōshinkai une fraction de seconde avant la désintégration de la Terre.",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 278 · Manga Tome 42, chap. 508",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["fusion", "danse-de-la-fusion"],
    jaHeadwords: ["フュージョン"],
    searchTerms: ["フュージョン", "Fusion", "Métamol"],
    school: "Peuple de la planète Métamol (メタモル星人)",
    segClassification: "Technique spéciale de fusion (特殊)",
    segCategory: "special",
    mechanics:
      "Rituel appris par Son Goku dans l'Autre Monde auprès des habitants de la planète Métamol. Deux combattants de taille et de niveau de ki rigoureusement alignés exécutent une chorégraphie symétrique pour fusionner en un seul guerrier inédit (Gotenks, Gogeta) surpassant largement la somme de leurs forces.",
    execution:
      "Les deux partenaires doivent synchroniser parfaitement leur ki, exécuter en miroir exact les pas et inclinaisons de la danse (« Fu… sion… Haa !! ») et faire se toucher leurs index au degré près.",
    strengthsAndLimits:
      "La fusion dure 30 minutes (et se réduit fortement en Super Saiyan 3, à environ 5 minutes pour Gotenks SSJ3). Le moindre décalage d'angle ou de ki produit une fusion ratée (obèse ou squelettique) imposant d'attendre 30 minutes avant de recommencer.",
    citations: [
      {
        key: "fusion-d7-154",
        title: "Conditions de symétrie et puissance — Daizenshuu 7",
        tier: "databook",
        quoteJa:
          "メタモル星人の得意とする技。悟空は、あの世で会ったメタモル星人から、この術を習った。ふたりの人間の力や体の大きさが、ごく近い場合にだけ合体できる術で、ふたりが合体することにより、それぞれの術者をはるかに超えるパワーと技を持つ別の人格が誕生する。",
        romaji:
          "Metamoru-seijin no tokui to suru waza… Futari no ningen no chikara ya karada no ōkisa ga, goku chikai baai ni dake gattai dekiru jutsu de, sorezore no jutsusha o haruka ni koeru pawā to waza o motsu betsu no jinkaku ga tanjō suru.",
        translationFr:
          "« Technique de prédilection des Métamorans apprise par Son Goku dans L'Autre Monde. Elle ne permet la fusion que si la force et la taille des deux personnes sont très proches, donnant naissance à une nouvelle personnalité dotée d'une puissance et de techniques dépassant de loin celles des deux utilisateurs. »",
        sourceLabel: "Daizenshuu 7 — 技事典, p. 154 · Chōzenshū 4, p. 168",
        sourceHref: "/wiki/databooks/4#planche-154",
      },
      {
        key: "fusion-anime-dbz247",
        title: "Explication des conditions par Son Goku",
        tier: "anime",
        speaker: "Son Goku — Dragon Ball Z, épisode 247 / DB Kai, ép. 129",
        quoteJa:
          "フュージョンはな、2人の気の大きさをぴったり合わせて、左右対称のポーズを完璧に決めなきゃ失敗すんだ！",
        romaji:
          "Fyūjon wa na, futari no ki no ōkisa o pittari awasete, sayū taishō no pōzu o kanpeki ni kimenakya shippai sunda!",
        translationFr:
          "« Pour la Fusion, il faut égaliser parfaitement vos deux ki et exécuter la pose symétrique à la perfection, sinon ça rate ! »",
        sourceLabel: "Transcription Animé — Dragon Ball Z, ép. 247 · Manga Tome 40, chap. 469",
        sourceHref: "/wiki/episodes",
      },
    ],
  },
  {
    slugs: ["poing-du-dragon", "ryuken", "dragon-fist"],
    ids: [620],
    jaHeadwords: ["龍拳"],
    searchTerms: ["龍拳", "Poing du dragon", "Ryūken", "Dragon Fist"],
    school: "Technique originale de film / animé ☆ (Son Goku SSJ3)",
    segClassification: "Technique de ki — Film / Animé ☆ (気功)",
    segCategory: "ki-basic",
    animeOnly: true,
    mechanics:
      "Technique spectaculaire propre aux films Toei et à *Dragon Ball GT* (marquée ☆ dans *Daizenshuu 7* et *Chōzenshū 4*). L'aura de combat poussée à son paroxysme explose du poing projeté de Son Goku sous la forme d'un dragon doré étincelant qui transperce puis enlace sa cible jusqu'à la désintégrer.",
    execution:
      "Son Goku concentre toute son énergie de combat dans un seul poing, bondit droit sur son ennemi et libère son aura draconique à l'impact.",
    strengthsAndLimits:
      "Abat instantanément le monstre fantôme Hirudegarn dans le film *L'Attaque du Dragon* (puis Super C-17 et San Shinron dans *DBGT*). Elle n'apparaît pas dans les 42 tomes du manga original (elle est classée ☆ œuvre dérivée).",
    citations: [
      {
        key: "dragonfist-c4-175",
        title: "Notice officielle (☆ Film / Animé) — Chōzenshū 4",
        tier: "databook",
        animeOnly: true,
        quoteJa:
          "劇場版『龍拳爆発!!悟空がやらねば誰がやる』で、超サイヤ人3になった悟空が幻魔人ヒルデガーンを撃破した必殺技。悟空が打ち出した拳から、すさまじいまでに高めた闘気が一気に爆発。その悟空の闘気が光り輝く黄金の龍となって出現、ヒルデガーンの体を貫いた後で絡みつき、その強力なパワーで消滅させた。",
        romaji:
          "Gekijōban « Ryūken Bakuhatsu!! » de, Chō Saiya-jin Surī ni natta Gokū ga Hirudegān o gekiha shita hissatsuwaza… Sono Gokū no tōki ga hikarikagayaku ōgon no ryū to natte shutsugen.",
        translationFr:
          "« Technique spéciale avec laquelle Son Goku en Super Saiyan 3 abattit Hirudegarn dans le film *L'Attaque du Dragon*. Son aura de combat explose de son poing en un dragon doré étincelant qui transperce l'ennemi, s'enroule autour de lui et le désintègre. »",
        sourceLabel: "Chōzenshū 4 — 技事典, p. 175 · Daizenshuu 7, p. 159",
        sourceHref: "/wiki/databooks/19#planche-175",
      },
      {
        key: "dragonfist-movie13",
        title: "Coup de grâce contre Hirudegarn ☆",
        tier: "anime",
        animeOnly: true,
        speaker: "Son Goku SSJ3 — Film DBZ n° 13 (L'Attaque du Dragon)",
        quoteJa: "オラがやらなきゃ誰がやる！！龍拳――っ！！",
        romaji: "Ora ga yaranakya dare ga yaru!! Ryūken!!",
        translationFr: "« Si ce n'est pas moi qui le fais, qui le fera ?! Poing du Dragon !! »",
        sourceLabel: "Transcription Film ☆ — DBZ Film 13 (Ryūken Bakuhatsu!!)",
        sourceHref: "/wiki/movies",
      },
    ],
  },
];

export const TECHNIQUE_DOSSIER_PROFILES: readonly TechniqueDossierProfile[] = [
  ...CORE_TECHNIQUE_DOSSIER_PROFILES,
  ...EXTENDED_TECHNIQUE_PROFILES,
  ...DBS_AND_MOVIE_TECHNIQUE_PROFILES,
];

function normalizeQuoteSignature(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\s「」『』【】()（）・、。,.!！?？…―—\-*#☆]/g, "")
    .toLowerCase();
}

function parseDatabookHrefKey(href?: string): string | null {
  if (!href) return null;
  const match = /\/wiki\/databooks\/(\d+)#planche-(\d+)/.exec(href);
  if (!match) return null;
  return `db-${match[1]}-p${match[2]}`;
}

/**
 * Guarantees zero duplicate databook plates or duplicate Japanese quotes between
 * curated primary citations, curated variant guide quotes, and dynamically
 * indexed `bot.db_databooks.pages` excerpts.
 */
export function deduplicateDatabookExcerpts(
  excerpts: readonly DatabookTechniqueExcerpt[],
  curatedCitations: readonly TechniqueCitationItem[],
  variantQuotes: readonly TechniqueVariantGuideQuote[] = [],
): DatabookTechniqueExcerpt[] {
  const coveredPlateKeys = new Set<string>();
  const coveredSignatures: string[] = [];

  for (const c of curatedCitations) {
    const plateKey = parseDatabookHrefKey(c.sourceHref);
    if (plateKey) coveredPlateKeys.add(plateKey);
    const sig = normalizeQuoteSignature(c.quoteJa);
    if (sig.length >= 16) coveredSignatures.push(sig);
  }
  for (const v of variantQuotes) {
    const plateKey = parseDatabookHrefKey(v.sourceHref);
    if (plateKey) coveredPlateKeys.add(plateKey);
    const sig = normalizeQuoteSignature(v.quoteJa);
    if (sig.length >= 16) coveredSignatures.push(sig);
  }

  const out: DatabookTechniqueExcerpt[] = [];
  const seenKeys = new Set<string>();
  const seenExcerptsSig = new Set<string>();

  for (const ex of excerpts) {
    if (seenKeys.has(ex.key) || coveredPlateKeys.has(ex.key)) continue;
    const sig = normalizeQuoteSignature(ex.quoteJa);
    if (sig.length >= 16) {
      if (seenExcerptsSig.has(sig)) continue;
      const overlapsCurated = coveredSignatures.some(
        (cur) => cur.includes(sig.slice(0, 28)) || sig.includes(cur.slice(0, 28)),
      );
      if (overlapsCurated) continue;
      seenExcerptsSig.add(sig);
    }
    seenKeys.add(ex.key);
    out.push(ex);
  }

  return out;
}

function foldForMatch(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g, " ")
    .trim();
}

/**
 * Matches a `bot.db_techniques` row to its curated dossier profile (by exact
 * id, canonical slug, Japanese headword, or folded name).
 */
export function resolveTechniqueDossierProfile(tech: {
  id: number;
  slug: string;
  name: string;
  nameJa?: string | null;
}): TechniqueDossierProfile | null {
  const slugLower = tech.slug.toLowerCase().trim();
  const jaTrim = tech.nameJa?.trim() ?? "";
  const foldedName = foldForMatch(tech.name);

  for (const profile of TECHNIQUE_DOSSIER_PROFILES) {
    if (profile.ids?.includes(tech.id)) return profile;
    if (profile.slugs.some((s) => s === slugLower)) return profile;
    if (jaTrim && profile.jaHeadwords.some((ja) => ja === jaTrim)) return profile;
    if (foldedName && profile.slugs.some((s) => foldForMatch(s) === foldedName)) {
      return profile;
    }
  }
  return null;
}

/**
 * Builds the search needles used to locate a technique across `bot.db_databooks`
 * pages and `bot.db_episodes` synopses.
 */
export function buildTechniqueSearchTerms(
  tech: { name: string; nameJa?: string | null; nameRomaji?: string | null },
  profile: TechniqueDossierProfile | null,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (raw: string | null | undefined) => {
    const clean = raw?.trim();
    if (!clean || clean.length < 3) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };

  if (profile) {
    for (const ja of profile.jaHeadwords) push(ja);
    for (const term of profile.searchTerms) push(term);
  }
  push(tech.nameJa);
  push(tech.name);
  push(tech.nameRomaji);
  return out.slice(0, 6);
}

function cleanMarkdownCell(raw: string): string {
  return raw
    .replace(/\\\|/g, "|")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function containsAnyTerm(text: string, terms: readonly string[]): boolean {
  const lower = text.toLowerCase();
  return terms.some((t) => lower.includes(t.toLowerCase()));
}

/**
 * Pure parser for a databook plate's `text` (often a bilingual markdown table
 * `| 日本語 (Transcription) | Français (Traduction) |` in Daizenshuu 7 /
 * Chōzenshū 4 / Super Exciting Guide) and optional `text_fr`.
 *
 * Extracts the most relevant Japanese + French passage mentioning the technique.
 */
export function extractDatabookTechniqueExcerpts(params: {
  databookId: number;
  databookTitle: string;
  databookCategory: string | null;
  pageNumber: number;
  verified?: boolean;
  image?: string | null;
  text?: string | null;
  textFr?: string | null;
  terms: readonly string[];
}): DatabookTechniqueExcerpt | null {
  const rawText = (params.text ?? "").trim();
  const rawFr = (params.textFr ?? "").trim();
  if (!rawText && !rawFr) return null;

  const isDictionary = TECHNIQUE_DICTIONARY_BOOK_IDS.has(params.databookId);
  const lines = rawText.split(/\r?\n/);

  // 1. Parse bilingual markdown table sections (`| JA | FR |`), keeping track of the nearest heading.
  let currentHeading: string | null = null;
  let headingMatches = false;
  const matchedJaParts: string[] = [];
  const matchedFrParts: string[] = [];
  let matchedHeading: string | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (/^#{1,4}\s+/.test(trimmed)) {
      const headingText = cleanMarkdownCell(trimmed.replace(/^#{1,4}\s+/, ""));
      // If we already collected a dedicated section for this technique, stop at the next heading.
      if (
        matchedJaParts.length > 0 &&
        headingMatches &&
        !containsAnyTerm(headingText, params.terms)
      ) {
        break;
      }
      currentHeading = headingText;
      headingMatches = containsAnyTerm(headingText, params.terms);
      if (headingMatches && !matchedHeading) {
        matchedHeading = headingText;
      }
      continue;
    }

    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      // Skip header/separator rows.
      if (/^\|\s*-+\s*\|/.test(trimmed)) continue;
      if (/日本語\s*\(Transcription\)/i.test(trimmed)) continue;

      const cells = trimmed
        .slice(1, -1)
        .split(/(?<!\\)\|/)
        .map((c) => cleanMarkdownCell(c));

      if (cells.length >= 2) {
        const jaCell = cells[0] ?? "";
        const frCell = cells[1] ?? "";
        const rowMatches =
          headingMatches ||
          containsAnyTerm(jaCell, params.terms) ||
          containsAnyTerm(frCell, params.terms);

        if (rowMatches) {
          // Avoid pure illustration caption noise when we already have body text.
          if (/^(?:▲|▼|▶|◀|図版説明)/.test(jaCell) && matchedJaParts.length > 0) continue;
          if (!matchedHeading && currentHeading) matchedHeading = currentHeading;
          if (jaCell) matchedJaParts.push(jaCell);
          if (frCell) matchedFrParts.push(frCell);
          if (matchedJaParts.join(" ").length >= 420) break;
        }
      }
    }
  }

  let quoteJa = matchedJaParts.join(" ").trim();
  let translationFr = matchedFrParts.join(" ").trim() || null;

  // 2. Fallback: plain text (non-table plates) — extract a bounded window around the match.
  if (!quoteJa) {
    const lower = rawText.toLowerCase();
    let hitIndex = -1;
    for (const term of params.terms) {
      const idx = lower.indexOf(term.toLowerCase());
      if (idx !== -1) {
        hitIndex = idx;
        break;
      }
    }
    if (hitIndex === -1 && rawFr) {
      const frLower = rawFr.toLowerCase();
      for (const term of params.terms) {
        const idx = frLower.indexOf(term.toLowerCase());
        if (idx !== -1) {
          const start = Math.max(0, idx - 80);
          const end = Math.min(rawFr.length, idx + 360);
          translationFr = cleanMarkdownCell(rawFr.slice(start, end));
          quoteJa = cleanMarkdownCell(rawText.slice(0, 320));
          break;
        }
      }
    } else if (hitIndex !== -1) {
      const start = Math.max(0, hitIndex - 60);
      const end = Math.min(rawText.length, hitIndex + 360);
      quoteJa = cleanMarkdownCell(rawText.slice(start, end));
      if (rawFr) {
        translationFr = cleanMarkdownCell(rawFr.slice(0, 420));
      }
    }
  }

  if (!quoteJa && !translationFr) return null;

  // Bound lengths cleanly for card display.
  if (quoteJa.length > 520) quoteJa = `${quoteJa.slice(0, 517).trimEnd()}…`;
  if (translationFr && translationFr.length > 580) {
    translationFr = `${translationFr.slice(0, 577).trimEnd()}…`;
  }

  return {
    key: `db-${params.databookId}-p${params.pageNumber}`,
    databookId: params.databookId,
    databookTitle: params.databookTitle,
    databookCategory: params.databookCategory,
    pageNumber: params.pageNumber,
    verified: Boolean(params.verified),
    image: params.image?.trim() || null,
    heading: matchedHeading,
    quoteJa: quoteJa || "—",
    translationFr,
    href: `/wiki/databooks/${params.databookId}#planche-${params.pageNumber}`,
    isDictionary,
  };
}
