// SPDX-License-Identifier: Apache-2.0
/**
 * Central canonical Dragon Ball SEO keyword registry for dragonballfr.com & dbmedia.fun.
 * Strictly factual, canonical terminology (Akira Toriyama manga, Toei anime, official databooks).
 */

export const DRAGON_BALL_CORE_KEYWORDS = [
  "Dragon Ball",
  "Dragon Ball Z",
  "Dragon Ball Super",
  "Dragon Ball Daima",
  "Dragon Ball Z Kai",
  "Dragon Ball GT",
  "Dragon Ball France",
  "DBFR",
  "DBMedia",
  "Shenron",
  "Akira Toriyama",
  "鳥山明",
  "Son Goku",
  "Vegeta",
  "Super Saiyan",
  "Ultra Instinct",
  "encyclopédie Dragon Ball",
  "wiki Dragon Ball français",
  "canon Dragon Ball",
  "manga Dragon Ball",
  "databooks Dragon Ball",
  "Daizenshuu",
  "Chozenshu",
  "épisodes Dragon Ball",
  "films Dragon Ball",
  "chronologie Dragon Ball",
  "Dragon Ball wiki",
  "Dragon Ball encyclopedia",
  "ドラゴンボール",
] as const;

export const DRAGON_BALL_MEDIA_KEYWORDS = [
  "Dragon Ball",
  "Dragon Ball Z",
  "Dragon Ball Super",
  "Dragon Ball Daima",
  "DBMedia",
  "DBFR TV",
  "regarder Dragon Ball",
  "épisodes Dragon Ball VF",
  "épisodes Dragon Ball VOSTFR",
  "films Dragon Ball",
  "OAV Dragon Ball",
  "chronologie Dragon Ball",
  "manga Dragon Ball lecture",
  "scans Dragon Ball",
  "databooks Dragon Ball",
  "Daizenshuu",
  "Chozenshu",
  "GIFs Dragon Ball",
  "OST Dragon Ball",
  "musiques Dragon Ball",
  "Akira Toriyama",
  "ドラゴンボール",
] as const;

export const DRAGON_BALL_WIKI_KEYWORDS = [
  "Dragon Ball",
  "Dragon Ball Z",
  "Dragon Ball Super",
  "Dragon Ball Daima",
  "wiki Dragon Ball",
  "encyclopédie Dragon Ball",
  "Akira Toriyama",
  "canon officiel Dragon Ball",
  "personnages Dragon Ball",
  "techniques Dragon Ball",
  "transformations Dragon Ball",
  "sagas Dragon Ball",
  "DBFR",
  "ドラゴンボール",
] as const;

export const DRAGON_BALL_GAMES_KEYWORDS = [
  "jeux Dragon Ball",
  "Dragon Ball Sparking Zero",
  "Dragon Ball FighterZ",
  "Dragon Ball Z Kakarot",
  "Dragon Ball Xenoverse 2",
  "Dragon Ball Legends",
  "Dokkan Battle",
  "Budokai Tenkaichi",
  "Dragon Ball Carddass",
  "Super Dragon Ball Heroes",
  "DBFR",
] as const;

export const DRAGON_BALL_NEWS_KEYWORDS = [
  "actualités Dragon Ball",
  "news Dragon Ball",
  "Dragon Ball Super actualités",
  "Dragon Ball Daima news",
  "Akira Toriyama",
  "Toyotaro",
  "Shueisha",
  "V-Jump",
  "Toei Animation",
  "DBFR",
] as const;

/** Deduplicate and bound keyword lists for clean `<meta name="keywords">` and JSON-LD `keywords`. */
export function mergeKeywords(
  ...groups: ReadonlyArray<ReadonlyArray<string | null | undefined> | string | null | undefined>
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const group of groups) {
    if (!group) continue;
    const items = typeof group === "string" ? group.split(",") : group;
    for (const raw of items) {
      const value = raw?.trim();
      if (!value) continue;
      const key = value.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(value);
      if (out.length >= 24) return out;
    }
  }
  return out;
}
