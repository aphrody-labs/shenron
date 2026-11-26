// SPDX-License-Identifier: Apache-2.0
/**
 * Multilingual ML relevance classifier, entity extractor, language detector,
 * and 64-bit SimHash near-duplicate detector for worldwide Dragon Ball harvesting.
 *
 * Combines:
 *  - Multi-script ontology & BM25-like saturated term scoring (FR, EN, JA, ZH, KO, ES, PT, IT, DE, RU, AR)
 *  - Structured metadata signals (JSON-LD, OpenGraph, RSS/Atom, schema.org)
 *  - Optional dense ONNX / E5 neural embeddings (via `POST /api/v1/shenron/embed` or local `shenron rag embed`)
 *    fused with lexical scoring for semantic Dragon Ball classification across any language/country.
 */

export type HarvestCategory =
  | "anime"
  | "manga"
  | "games"
  | "cards"
  | "news"
  | "music"
  | "databook"
  | "archive"
  | "lore"
  | "community"
  | "media";

export interface ClassificationInput {
  url: string;
  title?: string;
  text?: string;
  jsonLd?: string;
  connector?: string;
  categoryHint?: HarvestCategory;
  langHint?: string;
}

export interface ClassificationResult {
  isDragonBall: boolean;
  relevanceScore: number;
  lexicalScore: number;
  semanticScore: number | null;
  mlMode: "hybrid-onnx" | "lexical-bm25";
  lang: string;
  country: string;
  category: HarvestCategory;
  entities: string[];
  simhash: string;
  contentHash: string;
}

export interface DenseEmbedder {
  readonly model: string;
  embed(texts: readonly string[]): Promise<number[][]>;
}

const FORBIDDEN_HOST_RE = /(?:^|\.)fandom\.com$/i;
const FANDOM_URL_PATTERN =
  typeof URLPattern === "function" ? new URLPattern({ hostname: "{*.}?fandom.com" }) : null;

/** Allows any HTTP/HTTPS Dragon Ball URL worldwide, excluding private schemes, credentials, and Fandom. */
export function isAllowedWorldwideUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    if (!parsed.hostname || parsed.hostname === "localhost") return false;
    let decoded = raw;
    for (let i = 0; i < 3; i++) {
      try {
        decoded = decodeURIComponent(decoded);
      } catch {
        break;
      }
    }
    if (
      FORBIDDEN_HOST_RE.test(parsed.hostname) ||
      Boolean(FANDOM_URL_PATTERN?.test(parsed.href)) ||
      /(?:^|[/.])fandom\.com(?:[/:?#]|$)/i.test(decoded)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function canonicalizeUrl(raw: string): string | null {
  if (!isAllowedWorldwideUrl(raw)) return null;
  try {
    const url = new URL(raw.trim());
    url.hash = "";
    const dropParams = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "fbclid",
      "gclid",
      "ref",
      "ref_src",
      "ref_url",
    ];
    for (const p of dropParams) url.searchParams.delete(p);
    url.searchParams.sort();
    return url.href;
  } catch {
    return null;
  }
}

interface WeightedTerm {
  term: string;
  weight: number;
  entity?: string;
  category?: HarvestCategory;
}

/** High-precision multilingual Dragon Ball ontology (Latin, Japanese, Chinese, Korean, Arabic, Cyrillic). */
const DRAGON_BALL_ONTOLOGY: readonly WeightedTerm[] = [
  // Core franchise across all scripts
  { term: "dragon ball", weight: 14, entity: "Dragon Ball" },
  { term: "dragonball", weight: 14, entity: "Dragon Ball" },
  { term: "dragon ball z", weight: 16, entity: "Dragon Ball Z", category: "anime" },
  { term: "dragon ball super", weight: 16, entity: "Dragon Ball Super", category: "anime" },
  { term: "dragon ball daima", weight: 18, entity: "Dragon Ball DAIMA", category: "anime" },
  { term: "dragon ball gt", weight: 15, entity: "Dragon Ball GT", category: "anime" },
  { term: "dragon ball kai", weight: 15, entity: "Dragon Ball Kai", category: "anime" },
  { term: "dragon ball heroes", weight: 15, entity: "Dragon Ball Heroes", category: "cards" },
  {
    term: "dragon ball super divers",
    weight: 18,
    entity: "Dragon Ball Super Divers",
    category: "cards",
  },
  { term: "ドラゴンボール", weight: 18, entity: "Dragon Ball" },
  { term: "ドラゴンボール超", weight: 18, entity: "Dragon Ball Super", category: "manga" },
  { term: "ドラゴンボールdaima", weight: 18, entity: "Dragon Ball DAIMA", category: "anime" },
  { term: "ドラゴンボールz", weight: 16, entity: "Dragon Ball Z", category: "anime" },
  { term: "七龙珠", weight: 18, entity: "Dragon Ball" },
  { term: "七龍珠", weight: 18, entity: "Dragon Ball" },
  { term: "龙珠超", weight: 18, entity: "Dragon Ball Super" },
  { term: "龍珠超", weight: 18, entity: "Dragon Ball Super" },
  { term: "드래곤볼", weight: 18, entity: "Dragon Ball" },
  { term: "دراغون بول", weight: 18, entity: "Dragon Ball" },
  { term: "драгон болл", weight: 18, entity: "Dragon Ball" },
  { term: "жемчуг дракона", weight: 18, entity: "Dragon Ball" },
  { term: "bola de dragón", weight: 16, entity: "Dragon Ball" },
  { term: "bola de drac", weight: 16, entity: "Dragon Ball" },

  // Iconic characters & transformations
  { term: "son goku", weight: 12, entity: "Son Goku" },
  { term: "goku", weight: 8, entity: "Son Goku" },
  { term: "sangoku", weight: 10, entity: "Son Goku" },
  { term: "孫悟空", weight: 14, entity: "Son Goku" },
  { term: "孙悟空", weight: 8, entity: "Son Goku" },
  { term: "손오공", weight: 10, entity: "Son Goku" },
  { term: "vegeta", weight: 10, entity: "Vegeta" },
  { term: "ベジータ", weight: 14, entity: "Vegeta" },
  { term: "贝吉塔", weight: 14, entity: "Vegeta" },
  { term: "ベジット", weight: 14, entity: "Vegito" },
  { term: "vegito", weight: 12, entity: "Vegito" },
  { term: "gogeta", weight: 12, entity: "Gogeta" },
  { term: "ゴジータ", weight: 14, entity: "Gogeta" },
  { term: "son gohan", weight: 12, entity: "Son Gohan" },
  { term: "gohan", weight: 9, entity: "Son Gohan" },
  { term: "孫悟飯", weight: 14, entity: "Son Gohan" },
  { term: "piccolo", weight: 6, entity: "Piccolo" },
  { term: "ピッコロ", weight: 10, entity: "Piccolo" },
  { term: "bulma", weight: 9, entity: "Bulma" },
  { term: "ブルマ", weight: 12, entity: "Bulma" },
  { term: "trunks", weight: 6, entity: "Trunks" },
  { term: "トランクス", weight: 12, entity: "Trunks" },
  { term: "krillin", weight: 10, entity: "Krillin" },
  { term: "krilin", weight: 10, entity: "Krillin" },
  { term: "クリリン", weight: 14, entity: "Krillin" },
  { term: "frieza", weight: 11, entity: "Frieza" },
  { term: "freezer", weight: 6, entity: "Frieza" },
  { term: "フリーザ", weight: 14, entity: "Frieza" },
  { term: "majin buu", weight: 13, entity: "Majin Buu" },
  { term: "魔人ブウ", weight: 14, entity: "Majin Buu" },
  { term: "broly", weight: 11, entity: "Broly" },
  { term: "ブロリー", weight: 14, entity: "Broly" },
  { term: "beerus", weight: 12, entity: "Beerus" },
  { term: "ビルス", weight: 14, entity: "Beerus" },
  { term: "whis", weight: 8, entity: "Whis" },
  { term: "ウイス", weight: 12, entity: "Whis" },
  { term: "shenron", weight: 12, entity: "Shenron" },
  { term: "神龍", weight: 12, entity: "Shenron" },
  { term: "saiyan", weight: 11, entity: "Saiyan" },
  { term: "saiyajin", weight: 12, entity: "Saiyan" },
  { term: "super saiyan", weight: 14, entity: "Super Saiyan" },
  { term: "サイヤ人", weight: 14, entity: "Saiyan" },
  { term: "超サイヤ人", weight: 15, entity: "Super Saiyan" },
  { term: "ultra instinct", weight: 13, entity: "Ultra Instinct" },
  { term: "身勝手の極意", weight: 16, entity: "Ultra Instinct" },
  { term: "kamehameha", weight: 12, entity: "Kamehameha" },
  { term: "かめはめ波", weight: 15, entity: "Kamehameha" },
  { term: "genkidama", weight: 12, entity: "Genkidama" },
  { term: "namek", weight: 10, entity: "Namek" },
  { term: "ナメック星", weight: 14, entity: "Namek" },

  // Creators, studios & databooks
  { term: "akira toriyama", weight: 13, entity: "Akira Toriyama", category: "lore" },
  { term: "toriyama", weight: 8, entity: "Akira Toriyama", category: "lore" },
  { term: "鳥山明", weight: 14, entity: "Akira Toriyama", category: "lore" },
  { term: "toyotarou", weight: 12, entity: "Toyotarou", category: "manga" },
  { term: "toyotaro", weight: 12, entity: "Toyotarou", category: "manga" },
  { term: "とよたろう", weight: 14, entity: "Toyotarou", category: "manga" },
  { term: "bird studio", weight: 12, entity: "Bird Studio", category: "lore" },
  { term: "capsule corporation tokyo", weight: 12, entity: "Capsule Corp Tokyo", category: "news" },
  { term: "daizenshuu", weight: 15, entity: "Daizenshuu", category: "databook" },
  { term: "chozenshuu", weight: 15, entity: "Chozenshuu", category: "databook" },
  { term: "大全集", weight: 14, entity: "Daizenshuu", category: "databook" },
  { term: "超全集", weight: 14, entity: "Chozenshuu", category: "databook" },
  { term: "kanzenshuu", weight: 14, entity: "Kanzenshuu", category: "lore" },
  { term: "kanzenban", weight: 11, entity: "Kanzenban", category: "manga" },
  { term: "v-jump", weight: 6, entity: "V-Jump", category: "manga" },

  // Video games & card games
  { term: "dokkan battle", weight: 15, entity: "Dokkan Battle", category: "games" },
  { term: "ドッカンバトル", weight: 16, entity: "Dokkan Battle", category: "games" },
  { term: "dragon ball legends", weight: 15, entity: "Dragon Ball Legends", category: "games" },
  { term: "sparking! zero", weight: 15, entity: "Sparking! ZERO", category: "games" },
  { term: "sparking zero", weight: 15, entity: "Sparking! ZERO", category: "games" },
  { term: "budokai tenkaichi", weight: 15, entity: "Budokai Tenkaichi", category: "games" },
  { term: "xenoverse", weight: 13, entity: "Dragon Ball Xenoverse", category: "games" },
  { term: "fighterz", weight: 14, entity: "Dragon Ball FighterZ", category: "games" },
  { term: "kakarot", weight: 11, entity: "Dragon Ball Z: Kakarot", category: "games" },
  { term: "the breakers", weight: 6, entity: "Dragon Ball: The Breakers", category: "games" },
  {
    term: "gekishin squadra",
    weight: 15,
    entity: "Dragon Ball Gekishin Squadra",
    category: "games",
  },
  { term: "fusion world", weight: 11, entity: "Fusion World TCG", category: "cards" },
  { term: "super card game", weight: 9, entity: "DB Super Card Game", category: "cards" },
];

const CATEGORY_SIGNALS: ReadonlyArray<{
  category: HarvestCategory;
  pattern: RegExp;
  bonus: number;
}> = [
  {
    category: "databook",
    pattern: /\b(daizenshuu|chozenshuu|databook|guidebook|encyclop|大全集|超全集)\b/i,
    bonus: 3,
  },
  {
    category: "cards",
    pattern: /\b(card\s*game|tcg|fusion\s*world|super\s*divers|heroes|ic\s*carddass|カード)\b/i,
    bonus: 3,
  },
  {
    category: "games",
    pattern:
      /\b(steam|playstation|xbox|nintendo|switch|dlc|patch\s*notes|dokkan|legends|xenoverse|fighterz|sparking|tenkaichi|kakarot|game|jeu\s*vidéo|ゲーム)\b/i,
    bonus: 2.5,
  },
  {
    category: "music",
    pattern:
      /\b(ost|soundtrack|musicbrainz|opening|ending|theme\s*song|album|single|discography|サントラ)\b/i,
    bonus: 3,
  },
  {
    category: "manga",
    pattern:
      /\b(manga|chapter|chapitre|volume|tome|tankobon|kanzenban|full\s*color|shonen\s*jump|v-?jump|漫画|コミック)\b/i,
    bonus: 2,
  },
  {
    category: "anime",
    pattern:
      /\b(episode|épisode|anime|season|saison|movie|film|ova|oav|trailer|crunchyroll|toei|アニメ|放送)\b/i,
    bonus: 2,
  },
  {
    category: "archive",
    pattern: /\b(archive\.org|internet\s*archive|scan|preservation|historical)\b/i,
    bonus: 2.5,
  },
  {
    category: "news",
    pattern:
      /\b(news|actualit|announcement|annonce|release\s*date|event|battle\s*hour|ニュース|お知らせ)\b/i,
    bonus: 1.5,
  },
  {
    category: "community",
    pattern: /\b(reddit|forum|discussion|thread|tier\s*list|fan\s*translation)\b/i,
    bonus: 1.5,
  },
];

/** Canonical Dragon Ball semantic prototypes for optional dense ONNX cosine scoring. */
export const DRAGON_BALL_SEMANTIC_PROTOTYPES: readonly string[] = [
  "Dragon Ball anime manga Son Goku Vegeta Akira Toriyama Saiyan Kamehameha Toei Animation Shueisha",
  "Dragon Ball Super DAIMA Beerus Whis Frieza Broly Gohan Piccolo Trunks Bulma Shenron episodes movies",
  "Dragon Ball video games Dokkan Battle Legends Sparking Zero Xenoverse FighterZ Kakarot Super Divers Fusion World TCG",
  "ドラゴンボール 孫悟空 ベジータ 鳥山明 東映アニメーション 集英社 漫画 アニメ 大全集",
];

/** Detect primary language from Unicode scripts, URL locale prefix, and stopword distribution. */
export function detectLanguage(text: string, url = "", langHint?: string): string {
  if (langHint && /^[a-z]{2}(?:-[a-z]{2})?$/i.test(langHint)) {
    return langHint.toLowerCase().slice(0, 2);
  }
  const sample = text.slice(0, 4000);
  if (/[\u3040-\u30ff]/.test(sample)) return "ja";
  if (/[\uac00-\ud7af]/.test(sample)) return "ko";
  if (/[\u4e00-\u9fff]/.test(sample)) return "zh";
  if (/[\u0600-\u06ff]/.test(sample)) return "ar";
  if (/[\u0400-\u04ff]/.test(sample)) return "ru";

  // Check URL host/path hints (e.g., fr.wikipedia.org, es.dragon-ball-official.com, /pt-br/)
  try {
    const u = new URL(url);
    const sub = u.hostname.split(".")[0]?.toLowerCase() ?? "";
    if (["fr", "en", "ja", "es", "pt", "de", "it", "ko", "zh", "pl", "nl", "ru"].includes(sub)) {
      return sub;
    }
    const seg = u.pathname.split("/").find(Boolean)?.toLowerCase() ?? "";
    if (/^(fr|en|ja|es|pt|de|it|ko|zh|pl)(?:-[a-z]{2})?$/.test(seg)) {
      return seg.slice(0, 2);
    }
  } catch {
    // ignore invalid URL
  }

  const lower = ` ${sample.toLowerCase()} `;
  const scores: Record<string, number> = {
    fr: (lower.match(/\b(les|des|une|dans|pour|avec|est|sont|épisode|personnage|série)\b/g) ?? [])
      .length,
    es: (lower.match(/\b(los|las|una|para|con|del|por|episodio|personaje|serie)\b/g) ?? []).length,
    pt: (lower.match(/\b(dos|das|uma|para|com|pelo|episódio|personagem|série|você)\b/g) ?? [])
      .length,
    de: (lower.match(/\b(der|die|das|und|mit|für|von|folge|charakter|staffel)\b/g) ?? []).length,
    it: (lower.match(/\b(degli|della|delle|nella|con|per|episodio|personaggio|stagione)\b/g) ?? [])
      .length,
    en: (lower.match(/\b(the|and|with|from|that|this|episode|character|series)\b/g) ?? []).length,
  };
  let bestLang = "en";
  let bestScore = 0;
  for (const [lang, count] of Object.entries(scores)) {
    if (count > bestScore) {
      bestScore = count;
      bestLang = lang;
    }
  }
  return bestLang;
}

/** Infer country/region code from ccTLD or detected language. */
export function inferCountry(url: string, lang: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    const tld = host.split(".").at(-1) ?? "";
    const tldMap: Record<string, string> = {
      jp: "JP",
      fr: "FR",
      es: "ES",
      br: "BR",
      mx: "MX",
      de: "DE",
      it: "IT",
      uk: "GB",
      cn: "CN",
      tw: "TW",
      kr: "KR",
      pl: "PL",
      ru: "RU",
      ca: "CA",
      au: "AU",
      eu: "EU",
    };
    if (tldMap[tld]) return tldMap[tld]!;
  } catch {
    // ignore
  }
  const langCountry: Record<string, string> = {
    ja: "JP",
    fr: "FR",
    es: "ES",
    pt: "BR",
    de: "DE",
    it: "IT",
    ko: "KR",
    zh: "CN",
    pl: "PL",
    ru: "RU",
    ar: "SA",
    en: "GLOBAL",
  };
  return langCountry[lang] ?? "GLOBAL";
}

function hash64Feature(input: string): bigint {
  if (typeof Bun.hash?.xxHash64 === "function") {
    return Bun.hash.xxHash64(input);
  }
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < input.length; i++) {
    hash ^= BigInt(input.charCodeAt(i));
    hash = (hash * prime) & mask;
  }
  return hash;
}

/** Compute deterministic 64-bit SimHash (hex) using native SIMD `Bun.hash.xxHash64` over normalized shingles. */
export function computeSimHash64(text: string): string {
  const normalized = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 16_000);
  if (!normalized) return "0000000000000000";

  const tokens =
    normalized.match(
      /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]{2}|[\p{L}\p{N}]{3,}/gu,
    ) ?? [];
  const features =
    tokens.length >= 3
      ? tokens.map((tok, i) => (i + 1 < tokens.length ? `${tok} ${tokens[i + 1]}` : tok))
      : [normalized];

  const weights = new Int32Array(64);
  for (const feat of features.slice(0, 1200)) {
    const h = hash64Feature(feat);
    for (let bit = 0; bit < 64; bit++) {
      if (((h >> BigInt(bit)) & 1n) === 1n) weights[bit]! += 1;
      else weights[bit]! -= 1;
    }
  }
  let fp = 0n;
  for (let bit = 0; bit < 64; bit++) {
    if (weights[bit]! > 0) fp |= 1n << BigInt(bit);
  }
  return fp.toString(16).padStart(16, "0");
}

/** Hamming distance between two 16-char hex 64-bit SimHashes. */
export function hammingDistance64(hexA: string, hexB: string): number {
  if (!/^[0-9a-f]{16}$/i.test(hexA) || !/^[0-9a-f]{16}$/i.test(hexB)) return 64;
  let x = BigInt(`0x${hexA}`) ^ BigInt(`0x${hexB}`);
  let dist = 0;
  while (x > 0n) {
    x &= x - 1n;
    dist++;
  }
  return dist;
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    const va = a[i]!;
    const vb = b[i]!;
    dot += va * vb;
    na += va * va;
    nb += vb * vb;
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom > 0 ? dot / denom : 0;
}

/**
 * Create a live dense ML embedder backed by Shenron's Rust ONNX/E5 endpoint (`/api/v1/shenron/embed`)
 * or local `shenron rag embed` binary (`fastembed` 7.8). Returns `null` if neither is configured/available.
 */
export function createOptionalMlEmbedder(
  envOverride?: Readonly<Record<string, string | undefined>>,
  fetcher: typeof fetch = fetch,
): DenseEmbedder | null {
  const env = envOverride ?? process.env;
  const aiUrl = (env.SHENRON_AI_HTTP_URL ?? env.SHENRON_EMBED_URL ?? "").trim().replace(/\/+$/, "");
  const aiToken = (env.SHENRON_AI_HTTP_TOKEN ?? env.SHENRON_ADMIN_TOKEN ?? "").trim();
  if (aiUrl && aiToken) {
    return {
      model: "shenron-e5-http",
      async embed(texts: readonly string[]): Promise<number[][]> {
        const res = await fetcher(`${aiUrl}/api/v1/shenron/embed`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${aiToken}`,
          },
          body: JSON.stringify({ texts: texts.map((t) => t.slice(0, 1500)), kind: "passage" }),
          signal: AbortSignal.timeout(12_000),
        });
        if (!res.ok) throw new Error(`embed HTTP ${res.status}`);
        const data = (await res.json()) as { vectors?: number[][] };
        if (!Array.isArray(data.vectors)) throw new Error("invalid embed response");
        return data.vectors;
      },
    };
  }
  return null;
}

let cachedPrototypeVectors: { model: string; vectors: number[][] } | null = null;

/**
 * Classify any document worldwide for Dragon Ball relevance, language, country, category,
 * mentioned entities, and 64-bit SimHash — boosted by dense ONNX embeddings when available.
 */
export async function classifyDragonBallDocument(
  input: ClassificationInput,
  options: {
    embedder?: DenseEmbedder | null;
    minRelevance?: number;
  } = {},
): Promise<ClassificationResult> {
  const title = (input.title ?? "").trim();
  const body = (input.text ?? "").trim();
  const jsonLd = (input.jsonLd ?? "").trim();
  const urlLower = input.url.toLowerCase();
  const titleLower = title.toLowerCase();
  const bodyLower = body.slice(0, 12_000).toLowerCase();
  const jsonLdLower = jsonLd.slice(0, 4_000).toLowerCase();

  let rawScore = 0;
  const entities = new Set<string>();
  const categoryScores = new Map<HarvestCategory, number>();
  if (input.categoryHint) {
    categoryScores.set(input.categoryHint, 2);
  }

  for (const entry of DRAGON_BALL_ONTOLOGY) {
    const t = entry.term;
    const inUrl =
      urlLower.includes(t.replace(/\s+/g, "-")) ||
      urlLower.includes(t.replace(/\s+/g, "_")) ||
      urlLower.includes(t);
    const inTitle = titleLower.includes(t);
    const inJsonLd = jsonLdLower.includes(t);
    const inBody = bodyLower.includes(t);

    if (inUrl || inTitle || inJsonLd || inBody) {
      let termScore = 0;
      if (inTitle) termScore += entry.weight * 1.4;
      if (inUrl) termScore += entry.weight * 1.15;
      if (inJsonLd) termScore += entry.weight * 0.85;
      if (inBody) termScore += entry.weight * 0.7;
      // BM25-like saturation per term
      rawScore += Math.min(entry.weight * 2.1, termScore);
      if (entry.entity) entities.add(entry.entity);
      if (entry.category) {
        categoryScores.set(entry.category, (categoryScores.get(entry.category) ?? 0) + 1.5);
      }
    }
  }

  // Normalize lexical score smoothly onto [0, 100] using saturation curve 100 * (1 - exp(-raw/38))
  const lexicalScore =
    rawScore <= 0 ? 0 : Math.min(100, Math.round(100 * (1 - Math.exp(-rawScore / 38)) * 10) / 10);

  // Category classification
  const combinedText = `${input.url} ${title} ${body.slice(0, 4000)} ${jsonLd.slice(0, 2000)}`;
  for (const sig of CATEGORY_SIGNALS) {
    if (sig.pattern.test(combinedText)) {
      categoryScores.set(sig.category, (categoryScores.get(sig.category) ?? 0) + sig.bonus);
    }
  }
  let category: HarvestCategory = input.categoryHint ?? "lore";
  let bestCatScore = -1;
  for (const [cat, score] of categoryScores) {
    if (score > bestCatScore) {
      bestCatScore = score;
      category = cat;
    }
  }

  // Optional live dense ML semantic scoring (fused with lexical score)
  let semanticScore: number | null = null;
  let mlMode: "hybrid-onnx" | "lexical-bm25" = "lexical-bm25";
  const embedder = options.embedder ?? null;
  if (embedder && (title.length > 0 || body.length >= 20)) {
    try {
      if (!cachedPrototypeVectors || cachedPrototypeVectors.model !== embedder.model) {
        const protoVecs = await embedder.embed(DRAGON_BALL_SEMANTIC_PROTOTYPES);
        cachedPrototypeVectors = { model: embedder.model, vectors: protoVecs };
      }
      const docSnippet = `${title}. ${body.slice(0, 900)}`.trim();
      const [docVec] = await embedder.embed([docSnippet]);
      if (docVec && cachedPrototypeVectors.vectors.length > 0) {
        const maxCos = Math.max(
          ...cachedPrototypeVectors.vectors.map((pv) => cosineSimilarity(docVec, pv)),
        );
        // Calibrate typical E5/BGE cosine similarity range [0.55 .. 0.92] -> [0 .. 100]
        const calibrated = Math.max(0, Math.min(100, ((maxCos - 0.55) / 0.37) * 100));
        semanticScore = Math.round(calibrated * 10) / 10;
        mlMode = "hybrid-onnx";
      }
    } catch {
      // Non-fatal: gracefully stay on lexical BM25 mode
    }
  }

  const relevanceScore =
    semanticScore !== null
      ? Math.round((0.6 * lexicalScore + 0.4 * semanticScore) * 10) / 10
      : lexicalScore;

  const lang = detectLanguage(`${title} ${body}`, input.url, input.langHint);
  const country = inferCountry(input.url, lang);
  const simhash = computeSimHash64(`${title} ${body}`);
  const contentHash = new Bun.CryptoHasher("sha256")
    .update(`${title}\n${body.slice(0, 100_000)}`)
    .digest("hex");

  const minRelevance = options.minRelevance ?? 18;
  return {
    isDragonBall: relevanceScore >= minRelevance,
    relevanceScore,
    lexicalScore,
    semanticScore,
    mlMode,
    lang,
    country,
    category,
    entities: [...entities].slice(0, 24),
    simhash,
    contentHash,
  };
}
