// SPDX-License-Identifier: Apache-2.0

export type NewsCategory = "games" | "figures" | "manga" | "anime" | "cards" | "events";

export const NEWS_CATEGORIES: readonly NewsCategory[] = [
  "games",
  "figures",
  "manga",
  "anime",
  "cards",
  "events",
] as const;

export interface NewsCategoryMeta {
  id: NewsCategory;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  quickQueries: string[];
}

export const NEWS_CATEGORY_META: Record<NewsCategory, NewsCategoryMeta> = {
  games: {
    id: "games",
    label: "Jeux vidéo",
    shortLabel: "Jeux",
    description: "Sparking! ZERO, Xenoverse, Dokkan Battle, Legends, Kakarot, Super Divers…",
    badgeClass: "border-sky-400/35 bg-sky-500/15 text-sky-200",
    quickQueries: ["Sparking! ZERO", "Dokkan Battle", "Dragon Ball Legends", "Xenoverse"],
  },
  figures: {
    id: "figures",
    label: "Figurines & Merch",
    shortLabel: "Figurines",
    description: "S.H.Figuarts, Figuarts ZERO, Ichiban Kuji, Banpresto, Tamashii Nations…",
    badgeClass: "border-amber-400/35 bg-amber-500/15 text-amber-200",
    quickQueries: ["S.H.Figuarts", "Ichiban Kuji", "Figuarts ZERO", "Banpresto"],
  },
  manga: {
    id: "manga",
    label: "Sorties Manga",
    shortLabel: "Manga",
    description: "Chapitres Dragon Ball Super, tomes, V-Jump, Saikyo Jump, Toyotarō…",
    badgeClass: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
    quickQueries: ["Dragon Ball Super", "V-Jump", "Toyotarō", "Tome"],
  },
  anime: {
    id: "anime",
    label: "Anime & Films",
    shortLabel: "Anime",
    description: "Dragon Ball DAIMA, films, Blu-ray/DVD, diffusions, seiyū et trailers…",
    badgeClass: "border-rose-400/35 bg-rose-500/15 text-rose-200",
    quickQueries: ["DAIMA", "Super Hero", "Broly", "Blu-ray"],
  },
  cards: {
    id: "cards",
    label: "Cartes & TCG",
    shortLabel: "Cartes",
    description: "Dragon Ball Super Card Game, Fusion World, Super Divers, Carddass…",
    badgeClass: "border-violet-400/35 bg-violet-500/15 text-violet-200",
    quickQueries: ["Fusion World", "Super Divers", "Card Game", "Booster"],
  },
  events: {
    id: "events",
    label: "Événements & Annonces",
    shortLabel: "Événements",
    description: "Battle Hour, Jump Festa, Genkidamatsuri, expositions et anniversaires…",
    badgeClass: "border-dbz-orange/40 bg-dbz-orange/15 text-orange-200",
    quickQueries: ["Battle Hour", "Jump Festa", "Anniversaire", "Genkidamatsuri"],
  },
};

export const QUICK_NEWS_QUERIES: Array<{ label: string; query: string; category?: NewsCategory }> =
  [
    { label: "Sparking! ZERO", query: "Sparking", category: "games" },
    { label: "Dragon Ball DAIMA", query: "DAIMA", category: "anime" },
    { label: "S.H.Figuarts", query: "Figuarts", category: "figures" },
    { label: "Ichiban Kuji", query: "Ichiban Kuji", category: "figures" },
    { label: "Dokkan Battle", query: "Dokkan", category: "games" },
    { label: "DB Legends", query: "Legends", category: "games" },
    { label: "Fusion World", query: "Fusion World", category: "cards" },
    { label: "Super Divers", query: "Super Divers", category: "cards" },
    { label: "Manga DBS", query: "Dragon Ball Super", category: "manga" },
    { label: "Battle Hour", query: "Battle Hour", category: "events" },
  ];

const CATEGORY_PATTERNS: Array<{ category: NewsCategory; pattern: RegExp }> = [
  {
    category: "games",
    pattern:
      /(?:\b(?:sparking|xenoverse|dokkan|legends|kakarot|fighterz|breakers|gekishin|squadra|super divers|sdbh|heroes|bandai namco|jeu(?:x)? vid[eé]o|video game|game|dlc|playstation|ps5|ps4|xbox|nintendo switch|steam|pc)\b|ゲーム|ドッカン|スパーキング|ゼノバース|レジェンズ|カカロット|ファイターズ|ブレイカーズ|ダイバーズ|バンダイナムコ)/i,
  },
  {
    category: "figures",
    pattern:
      /(?:\b(?:figurine|figure|figuarts|s\.?h\.?figuarts|figuarts zero|ichiban kuji|banpresto|grandista|match makers|gxmateria|solid edge|tamashii|adverge|gashapon|statue|wcf|world collectable|acrylic|merch|goodies|peluche|plush|apparel|t-shirt|tamagotchi)\b|フィギュア|一番くじ|プライズ|魂ネイション|バンプレスト|プラモデル|グッズ|アクリル|ぬいぐるみ|アパレル|ガシャポン)/i,
  },
  {
    category: "manga",
    pattern:
      /(?:\b(?:manga|v-jump|v\s*jump|saikyo jump|chapitre|chapter|tome|volume|tankobon|toyotaro|toyotar[oō]|dragon ball sd|full color|kanzenban|shonen jump|jump\+)\b|漫画|マンガ|Vジャンプ|最強ジャンプ|少年ジャンプ|とよたろう|コミックス|単行本|連載|鳥山明)/i,
  },
  {
    category: "anime",
    pattern:
      /(?:\b(?:anime|daima|super hero|broly|battle of gods|resurrection|film|movie|blu-ray|dvd|episode|[eé]pisode|diffusion|streaming|crunchyroll|toei|seiy[uū]|casting|bande-annonce|trailer|ost|soundtrack)\b|アニメ|ダイマ|映画|劇場版|声優|野沢雅子|東映|放送|配信|主題歌)/i,
  },
  {
    category: "cards",
    pattern:
      /(?:\b(?:card game|fusion world|carddass|ic carddass|tcg|carte(?:s)?|booster|starter deck|promo card|super divers)\b|カード|フュージョンワールド|カードダス|スーパーダイバーズ|ブースター|デッキ)/i,
  },
  {
    category: "events",
    pattern:
      /(?:\b(?:battle hour|jump festa|genkidamatsuri|tokyo game show|tgs|comic con|japan expo|exposition|exhibition|pop-up|cafe|caf[eé]|anniversaire|anniversary|[eé]v[eé]nement|event|campagne|campaign|collaboration|collab)\b|イベント|ジャンプフェスタ|展示|コラボ|ポップアップ|周年|記念|キャンペーン|カフェ)/i,
  },
];

export function classifyTextCategories(text: string): NewsCategory[] {
  const matched: NewsCategory[] = [];
  for (const { category, pattern } of CATEGORY_PATTERNS) {
    if (pattern.test(text)) matched.push(category);
  }
  return matched.length > 0 ? matched : ["events"];
}

export type NewsSourceKind = "editorial" | "official" | "external";
export type NewsLanguage = "fr" | "en" | "ja";

export interface NewsSearchItem {
  slug: string;
  title: string;
  excerpt: string;
  image: string | null;
  dateLabel: string | null;
  publishedIso: string;
  year: number | null;
  source: NewsSourceKind;
  sourceLabel: string;
  language?: NewsLanguage;
  externalUrl?: string | null;
  categories: NewsCategory[];
  primaryCategory: NewsCategory;
  tags: string[];
  readingMinutes?: number;
  hasVideo?: boolean;
  snippet?: string | null;
  score?: number;
}
