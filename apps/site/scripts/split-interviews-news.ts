// SPDX-License-Identifier: Apache-2.0
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { InterviewIndexEntry, InterviewRecord } from "../src/lib/interview-types";

const SITE_DIR = join(import.meta.dir, "..");
const INTERVIEWS_ALL_PATH = join(SITE_DIR, "src/data/interviews/all.json");
const INTERVIEWS_INDEX_PATH = join(SITE_DIR, "src/data/interviews/index.json");
const NEWS_DIR = join(SITE_DIR, "src/data/news");
const OFFICIAL_NEWS_PATH = join(NEWS_DIR, "official-news.json");
const MIGRATED_SLUGS_PATH = join(NEWS_DIR, "migrated-interview-slugs.json");

export type NewsCategory = "games" | "figures" | "manga" | "anime" | "cards" | "events";

export interface OfficialNewsRecord extends InterviewRecord {
  categories: NewsCategory[];
  primaryCategory: NewsCategory;
  publishedIso: string;
  cleanSummaryFr: string;
}

const FR_MONTHS: Record<string, number> = {
  janvier: 1,
  fevrier: 2,
  février: 2,
  mars: 3,
  avril: 4,
  mai: 5,
  juin: 6,
  juillet: 7,
  aout: 8,
  août: 8,
  septembre: 9,
  octobre: 10,
  novembre: 11,
  decembre: 12,
  décembre: 12,
};

function parsePublishedIso(record: InterviewRecord): string {
  const raw = (record.date ?? "").trim().toLowerCase();
  const fullMatch = raw.match(/^(\d{1,2})\s+([a-zàâäéèêëïîôöùûüç]+)\s+(\d{4})$/i);
  if (fullMatch) {
    const day = String(Number(fullMatch[1])).padStart(2, "0");
    const month = FR_MONTHS[fullMatch[2]] ?? record.month ?? 1;
    const year = fullMatch[3];
    return `${year}-${String(month).padStart(2, "0")}-${day}`;
  }
  if (record.year) {
    const mm = String(record.month ?? 1).padStart(2, "0");
    return `${record.year}-${mm}-01`;
  }
  return "1970-01-01";
}

function stripWdbnBoilerplate(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(
      /«?\s*Nouvelles hebdomadaires Dragon Ball\s*»?\s*est une série vidéo mise à jour chaque lundi[^.!?\n]*[.!?]?/gi,
      " ",
    )
    .replace(/Retrouvez Victory Uchida[^.\n]*qui vous présente[^.\n]*[.!?]?/gi, " ")
    .replace(
      /Weekly Dragon\s*Ball News"?\s*is a video series updated every Monday[^.!?\n]*[.!?]?/gi,
      " ",
    )
    .replace(/Weekly Dragonball News"?\s*est une livraison vidéo[^.!?\n]*[.!?]?/gi, " ")
    .replace(/V-Jump Editor Victory Uchida[^.!?\n]*[.!?]?/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildCleanSummary(record: InterviewRecord): string {
  const fromBody = stripWdbnBoilerplate(record.textFr ?? "");
  if (fromBody.length >= 40) {
    return fromBody.length > 220 ? `${fromBody.slice(0, 217).trim()}…` : fromBody;
  }
  const fromSummary = stripWdbnBoilerplate(record.summaryFr || record.titleFr || "");
  return fromSummary.length > 220 ? `${fromSummary.slice(0, 217).trim()}…` : fromSummary;
}

const CATEGORY_PATTERNS: Array<{ category: NewsCategory; pattern: RegExp }> = [
  {
    category: "games",
    pattern:
      /\b(sparking|xenoverse|dokkan|legends|kakarot|fighterz|breakers|gekishin|squadra|super divers|sdbh|heroes|bandai namco|jeu(?:x)? vid[eé]o|video game|game|dlc|playstation|ps5|ps4|xbox|nintendo switch|steam|pc)\b/i,
  },
  {
    category: "figures",
    pattern:
      /\b(figurine|figure|figuarts|s\.?h\.?figuarts|figuarts zero|ichiban kuji|banpresto|grandista|match makers|gxmateria|solid edge|tamashii|adverge|gashapon|statue|wcf|world collectable|acrylic|merch|goodies|peluche|plush|apparel|t-shirt|tamagotchi)\b/i,
  },
  {
    category: "manga",
    pattern:
      /\b(manga|v-jump|v\s*jump|saikyo jump|chapitre|chapter|tome|volume|tankobon|toyotaro|toyotar[oō]|dragon ball sd|full color|kanzenban|shonen jump|jump\+)\b/i,
  },
  {
    category: "anime",
    pattern:
      /\b(anime|daima|super hero|broly|battle of gods|resurrection|film|movie|blu-ray|dvd|episode|[eé]pisode|diffusion|streaming|crunchyroll|toei|seiy[uū]|casting|bande-annonce|trailer|ost|soundtrack)\b/i,
  },
  {
    category: "cards",
    pattern:
      /\b(card game|fusion world|carddass|ic carddass|tcg|carte(?:s)?|booster|starter deck|promo card|super divers)\b/i,
  },
  {
    category: "events",
    pattern:
      /\b(battle hour|jump festa|genkidamatsuri|tokyo game show|tgs|comic con|japan expo|exposition|exhibition|pop-up|cafe|caf[eé]|anniversaire|anniversary|[eé]v[eé]nement|event|campagne|campaign|collaboration|collab)\b/i,
  },
];

function classifyCategories(record: InterviewRecord): NewsCategory[] {
  const haystack = stripWdbnBoilerplate(
    [
      record.titleFr,
      record.titleEn,
      record.summaryFr,
      record.summaryEn,
      (record.textFr ?? "").slice(0, 2500),
      (record.textEn ?? "").slice(0, 2500),
    ].join(" "),
  );

  const matched: NewsCategory[] = [];
  for (const { category, pattern } of CATEGORY_PATTERNS) {
    if (pattern.test(haystack)) matched.push(category);
  }
  if (matched.length === 0) {
    matched.push("events");
  }
  return matched;
}

export function isNewsRecord(record: InterviewRecord): boolean {
  if (record.slug.startsWith("wdbn-")) return true;
  if (
    /weekly dragon ball news|nouvelles hebdomadaires/i.test(
      `${record.titleFr} ${record.titleEn} ${record.publication}`,
    ) &&
    !record.slug.startsWith("site-post-69445")
  ) {
    return true;
  }
  if (record.slug === "oricon-69229") return true;
  if (record.slug === "dragon-ball-official-site-toyotaro-drew-it-debuts-in-figure-form") {
    return true;
  }
  return false;
}

function main() {
  const existingInterviews = JSON.parse(
    readFileSync(INTERVIEWS_ALL_PATH, "utf8"),
  ) as InterviewRecord[];
  const existingNews = existsSync(OFFICIAL_NEWS_PATH)
    ? (JSON.parse(readFileSync(OFFICIAL_NEWS_PATH, "utf8")) as OfficialNewsRecord[])
    : [];
  const bySlug = new Map<string, InterviewRecord>();
  for (const item of existingInterviews) bySlug.set(item.slug, item);
  for (const item of existingNews) {
    if (!bySlug.has(item.slug)) bySlug.set(item.slug, item);
  }
  const all = [...bySlug.values()];
  const interviews: InterviewRecord[] = [];
  const news: OfficialNewsRecord[] = [];

  for (const record of all) {
    if (isNewsRecord(record)) {
      const categories = classifyCategories(record);
      news.push({
        ...record,
        categories,
        primaryCategory: categories[0],
        publishedIso: parsePublishedIso(record),
        cleanSummaryFr: buildCleanSummary(record),
      });
    } else {
      interviews.push(record);
    }
  }

  news.sort((a, b) => b.publishedIso.localeCompare(a.publishedIso) || b.slug.localeCompare(a.slug));

  const interviewIndex: InterviewIndexEntry[] = interviews.map(
    ({ textJa: _ja, textEn: _en, textFr: _fr, ...entry }) => entry,
  );
  const migratedSlugs = news.map((n) => n.slug).sort();

  mkdirSync(NEWS_DIR, { recursive: true });
  writeFileSync(INTERVIEWS_ALL_PATH, JSON.stringify(interviews, null, 2) + "\n", "utf8");
  writeFileSync(INTERVIEWS_INDEX_PATH, JSON.stringify(interviewIndex, null, 2) + "\n", "utf8");
  writeFileSync(OFFICIAL_NEWS_PATH, JSON.stringify(news, null, 2) + "\n", "utf8");
  writeFileSync(MIGRATED_SLUGS_PATH, JSON.stringify(migratedSlugs, null, 2) + "\n", "utf8");

  const counts: Record<string, number> = {};
  for (const n of news) {
    for (const c of n.categories) counts[c] = (counts[c] ?? 0) + 1;
  }

  console.log(
    `Split complete: ${interviews.length} interviews, ${news.length} official news items.`,
  );
  console.log("Category distribution:", counts);
}

main();
