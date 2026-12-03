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

/** Display metadata; the labels live in `news.categories.<id>.{label,short,description}`. */
export interface NewsCategoryMeta {
  id: NewsCategory;
  badgeClass: string;
}

export const NEWS_CATEGORY_META: Record<NewsCategory, NewsCategoryMeta> = {
  games: { id: "games", badgeClass: "border-sky-400/35 bg-sky-500/15 text-sky-200" },
  figures: { id: "figures", badgeClass: "border-amber-400/35 bg-amber-500/15 text-amber-200" },
  manga: { id: "manga", badgeClass: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200" },
  anime: { id: "anime", badgeClass: "border-rose-400/35 bg-rose-500/15 text-rose-200" },
  cards: { id: "cards", badgeClass: "border-violet-400/35 bg-violet-500/15 text-violet-200" },
  events: { id: "events", badgeClass: "border-dbz-orange/40 bg-dbz-orange/15 text-orange-200" },
};

/** Quick searches; the button labels live in `news.quickSearch.<id>`. */
export const QUICK_NEWS_QUERIES: Array<{ id: string; query: string; category?: NewsCategory }> = [
  { id: "sparkingZero", query: "Sparking", category: "games" },
  { id: "daima", query: "DAIMA", category: "anime" },
  { id: "figuarts", query: "Figuarts", category: "figures" },
  { id: "ichibanKuji", query: "Ichiban Kuji", category: "figures" },
  { id: "dokkan", query: "Dokkan", category: "games" },
  { id: "legends", query: "Legends", category: "games" },
  { id: "fusionWorld", query: "Fusion World", category: "cards" },
  { id: "superDivers", query: "Super Divers", category: "cards" },
  { id: "dbsManga", query: "Dragon Ball Super", category: "manga" },
  { id: "battleHour", query: "Battle Hour", category: "events" },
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
