// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { assetUrl } from "@/lib/assets";
import {
  LEGENDS_ROSTER,
  type LegendsElement,
  type LegendsRole,
  type LegendsUnit,
} from "@/lib/legends-data";
import {
  DOKKAN_ROSTER,
  type DokkanAlignment,
  type DokkanType,
  type DokkanUnit,
} from "@/lib/dokkan-data";

export interface ArtworkCrop {
  x: number; // 0..100 (% object-position X)
  y: number; // 0..100 (% object-position Y)
  zoom: number; // 100..220 (%)
  customUrl?: string;
}

interface CharRow {
  id: number;
  slug: string | null;
  name: string;
  race: string | null;
  image: string | null;
}

interface VariantRow {
  character_id: number;
  label: string | null;
  image: string | null;
}

function toRows<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (
    res &&
    typeof res === "object" &&
    "rows" in res &&
    Array.isArray((res as { rows: unknown }).rows)
  ) {
    return (res as { rows: T[] }).rows;
  }
  return [];
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Resolves real CDN character & variant artworks from PostgreSQL (`bot.db_characters` & `bot.db_character_variants`)
 * for every Legends / Dokkan roster unit.
 */
export async function resolveGameUnitArtworks(
  units: readonly { id: string; name: string; subtitle?: string; wikiSlug?: string }[],
): Promise<Record<string, string>> {
  const [charsRes, varsRes] = await Promise.all([
    db
      .execute(sql`
        SELECT id, slug, name, race, image
        FROM bot.db_characters
        WHERE COALESCE(image, '') <> ''
      `)
      .catch(() => []),
    db
      .execute(sql`
        SELECT character_id, label, image
        FROM bot.db_character_variants
        WHERE COALESCE(image, '') <> ''
      `)
      .catch(() => []),
  ]);

  const chars = toRows<CharRow>(charsRes);
  const variants = toRows<VariantRow>(varsRes);

  const bySlug = new Map<string, CharRow>();
  const byName = new Map<string, CharRow>();
  for (const c of chars) {
    if (c.slug) bySlug.set(c.slug.toLowerCase(), c);
    byName.set(norm(c.name), c);
  }

  const varsByCharId = new Map<number, VariantRow[]>();
  for (const v of variants) {
    const list = varsByCharId.get(v.character_id) ?? [];
    list.push(v);
    varsByCharId.set(v.character_id, list);
  }

  const NAME_ALIASES: Record<string, string[]> = {
    "son-goku": ["son goku", "goku", "kakarot"],
    vegeta: ["vegeta", "majin vegeta"],
    "son-gohan": ["son gohan", "gohan"],
    gogeta: ["gogeta"],
    vegetto: ["vegetto", "vegito"],
    freezer: ["freezer", "frieza", "golden freezer", "golden frieza"],
    broly: ["broly"],
    "majin-buu": ["boo", "buu", "majin boo", "majin buu"],
    cell: ["cell"],
    piccolo: ["piccolo"],
    trunks: ["trunks"],
    zamasu: ["zamasu"],
    "goku-black": ["goku black", "black"],
    gotenks: ["gotenks"],
    "c-17": ["c 17", "super c 17", "android 17"],
    hit: ["hit"],
    bardock: ["bardock"],
    bulma: ["bulma"],
    cooler: ["cooler"],
    janemba: ["janemba"],
    pan: ["pan"],
    nappa: ["nappa"],
    shin: ["kaioshin", "shin"],
    thales: ["thales", "turles"],
    chilled: ["chilled"],
    mai: ["mai"],
    "gamma-1": ["gamma"],
    baby: ["baby"],
    "li-shenron": ["omega", "shenron", "li shenron"],
  };

  const out: Record<string, string> = {};

  for (const u of units) {
    let matched: CharRow | undefined;
    if (u.wikiSlug) {
      matched = bySlug.get(u.wikiSlug.toLowerCase());
    }
    const nUnit = norm(`${u.name} ${u.subtitle ?? ""}`);
    if (!matched) {
      for (const [slug, keys] of Object.entries(NAME_ALIASES)) {
        if (keys.some((k) => nUnit.includes(k))) {
          matched = bySlug.get(slug) ?? byName.get(slug.replace(/-/g, " "));
          if (matched) break;
        }
      }
    }
    if (!matched) {
      // Direct substring match against DB character names
      for (const c of chars) {
        const nc = norm(c.name);
        if (nc.length >= 3 && nUnit.includes(nc)) {
          matched = c;
          break;
        }
      }
    }
    if (!matched) continue;

    // Try matching a specific form variant if available (UI, Beast, SSJ4, Blue, Rosé, Golden, Orange, Majin, SSJ2, SSJ3)
    const charVars = varsByCharId.get(matched.id) ?? [];
    const formKeywords = [
      "ultra instinct",
      "beast",
      "ssj4",
      "super saiyan 4",
      "blue",
      "rose",
      "golden",
      "orange",
      "majin",
      "ssj3",
      "super saiyan 3",
      "ssj2",
      "super saiyan 2",
      "ultime",
      "ultimate",
      "super",
    ].filter((kw) => nUnit.includes(kw));

    let chosenImage = matched.image;
    if (formKeywords.length > 0 && charVars.length > 0) {
      const hitVar = charVars.find((v) => {
        const nl = norm(v.label ?? "");
        return formKeywords.some((kw) => nl.includes(kw));
      });
      if (hitVar?.image) chosenImage = hitVar.image;
    }

    if (chosenImage) {
      const resolved = assetUrl(chosenImage);
      if (resolved) out[u.id] = resolved;
    }
  }

  return out;
}

const ELEM_CYCLE: readonly LegendsElement[] = ["RED", "YEL", "PUR", "GRN", "BLU"];
const ROLE_CYCLE: readonly LegendsRole[] = ["Melee", "Ranged", "Defense", "Support"];
const DOKKAN_TYPE_CYCLE: readonly DokkanType[] = ["AGL", "TEQ", "INT", "STR", "PHY"];

function inferCharacterProfile(
  name: string,
  raceRaw: string | null,
): {
  episode: string;
  alignment: DokkanAlignment;
  legendsTags: string[];
  dokkanCategories: string[];
  dokkanLinks: string[];
} {
  const n = norm(name);
  const r = norm(raceRaw ?? "");

  // Infer alignment
  const isVillain =
    /(freezer|frieza|cell|buu|boo|broly|zamasu|black|cooler|janemba|bojack|babidi|dabura|raditz|nappa|ginyu|zarbon|dodoria|c 19|c 20|gero|garlic|slug|thales|turles|baby|omega|shenron|chilled|king cold|moro|granola|gas|elec|gomah|deg[eu]su|pilaf|tao|piccolo daimao|tambourine|hirudegarn|metal cooler|android 13|super 17|frost|cabba)/.test(
      n,
    ) || /(demon du froid|majin|bio|tuffle)/.test(r);
  const alignment: DokkanAlignment = isVillain ? "Extreme" : "Super";

  // Infer Saga / Episode
  let episode = "Dragon Ball (Origine)";
  if (/(gomah|glorio|degesu|arinsu|pansy|kuu|duu|tamagami|daima)/.test(n)) {
    episode = "Dragon Ball Daima";
  } else if (/(gamma|hedo|magenta|cell max|beast|orange piccolo)/.test(n)) {
    episode = "Film : Super Hero";
  } else if (
    /(jiren|toppo|dyspo|kale|caulifla|kefla|hit|cabba|frost|ribrianne|bergamo|anilaza|champa|vados|zeno|grand pretre|whis|beerus)/.test(
      n,
    )
  ) {
    episode = "Saga Survie de l'Univers";
  } else if (/(zamasu|goku black|black|mai|gowasu|trunks du futur)/.test(n)) {
    episode = "Saga Futur (DBS)";
  } else if (
    /(buu|boo|dabura|babidi|gotenks|vegetto|vegito|videl|spopovich|kaioshin|shin|kibito|mister satan|hercule|ub|uub)/.test(
      n,
    )
  ) {
    episode = "Saga Boo (Z)";
  } else if (/(cell|c 16|c 17|c 18|c 19|c 20|gero|trunks|android)/.test(n)) {
    episode = "Saga Cell (Z)";
  } else if (
    /(freezer|frieza|ginyu|recoome|burter|jeice|guldo|zarbon|dodoria|nail|dende|bardock|king cold|cui|appule|namek)/.test(
      n,
    )
  ) {
    episode = "Saga Freezer (Z)";
  } else if (/(raditz|nappa|saibaman|vegeta|kaio|enma|yajirobe)/.test(n)) {
    episode = "Saga Saiyan (Z)";
  } else if (/(baby|omega|li shenron|nouva|eis|pan|giru|super 17|ledgic|rilldo|gt)/.test(n)) {
    episode = "Dragon Ball GT";
  } else if (
    /(broly|gogeta|cooler|janemba|bojack|tapion|hirudegarn|slug|thales|turles|garlic|pikkon|paikuhan|android 13|wheelo|paragus|cheelai|lemo)/.test(
      n,
    )
  ) {
    episode = "Films (Z)";
  } else if (
    /(goku|gohan|piccolo|krilin|tenshinhan|yamcha|chaozu|bulma|roshi|tortue geniale|chichi|goten)/.test(
      n,
    )
  ) {
    episode = "Saga Saiyan (Z)";
  }

  // Legends Tags
  const legendsTags: string[] = [];
  if (
    /(saiyan)/.test(r) ||
    /(goku|vegeta|broly|bardock|raditz|nappa|cabba|kale|caulifla|paragus|tarble)/.test(n)
  ) {
    legendsTags.push("Saiyan");
  }
  if (/(hybride|hybrid)/.test(r) || /(gohan|trunks|goten|pan|bra|gotenks)/.test(n)) {
    legendsTags.push("Hybrid Saiyan");
  }
  if (/(goku|gohan|goten|pan|bardock|chichi)/.test(n)) legendsTags.push("Son Family");
  if (/(vegeta|trunks|bra|bulma|king vegeta|tarble)/.test(n)) legendsTags.push("Vegeta Clan");
  if (/(gogeta|vegetto|vegito|gotenks|kefla|zamasu)/.test(n)) legendsTags.push("Fusion Warrior");
  if (
    /(dieu|ange|kaioshin|divin)/.test(r) ||
    /(beerus|whis|vados|champa|zamasu|black|shin|gowasu|zeno|blue|god|ultra instinct)/.test(n)
  ) {
    legendsTags.push("God Ki");
  }
  if (
    /(demon du froid|frieza)/.test(r) ||
    /(freezer|frieza|cooler|king cold|chilled|frost)/.test(n)
  ) {
    legendsTags.push("Lineage of Evil");
  }
  if (
    /(cyborg|androide|bio)/.test(r) ||
    /(cell|c 16|c 17|c 18|c 19|c 20|gamma|gero|android)/.test(n)
  ) {
    legendsTags.push("Android");
  }
  if (
    /(namek|majin|bio)/.test(r) ||
    /(piccolo|cell|buu|boo|janemba|zamasu|slug|nail|dende)/.test(n)
  ) {
    legendsTags.push("Regeneration");
  }
  if (episode === "Saga Boo (Z)") legendsTags.push("Majin Buu Saga");
  if (episode === "Saga Futur (DBS)") legendsTags.push("Future");
  if (episode === "Films (Z)" || episode === "Film : Broly" || episode === "Film : Super Hero") {
    legendsTags.push("Movies");
  }
  if (episode === "Dragon Ball GT") legendsTags.push("GT");
  if (episode === "Saga Survie de l'Univers") legendsTags.push("Universe Rep");
  if (isVillain) legendsTags.push("Powerful Opponent");
  if (legendsTags.length === 0) legendsTags.push("Super Warrior");

  // Dokkan Categories
  const dokkanCategories: string[] = [];
  if (legendsTags.includes("Saiyan") && !legendsTags.includes("Hybrid Saiyan")) {
    dokkanCategories.push("Pure Saiyans");
  }
  if (legendsTags.includes("Hybrid Saiyan")) dokkanCategories.push("Hybrid Saiyans");
  if (legendsTags.includes("God Ki")) dokkanCategories.push("Realm of Gods");
  if (legendsTags.includes("Lineage of Evil")) dokkanCategories.push("Wicked Bloodline");
  if (legendsTags.includes("Android") || legendsTags.includes("Regeneration")) {
    dokkanCategories.push("Artificial Life Forms");
  }
  if (legendsTags.includes("Fusion Warrior")) dokkanCategories.push("Fusion");
  if (episode === "Saga Boo (Z)") dokkanCategories.push("Majin Buu Saga");
  if (episode === "Saga Futur (DBS)") dokkanCategories.push("Future Saga");
  if (episode === "Saga Survie de l'Univers")
    dokkanCategories.push("Representatives of Universe 7");
  if (episode === "Films (Z)" || episode === "Film : Broly" || episode === "Film : Super Hero") {
    dokkanCategories.push(isVillain ? "Movie Bosses" : "Movie Heroes");
  }
  if (/(goku|gohan|goten|krilin|roshi|yamcha|cell|buu)/.test(n))
    dokkanCategories.push("Kamehameha");
  if (!isVillain) {
    dokkanCategories.push("Earth-Bred Fighters");
    if (episode === "Film : Super Hero" || episode === "Saga Survie de l'Univers") {
      dokkanCategories.push("Super Heroes");
    }
  } else {
    dokkanCategories.push("Uncontrollable Power");
  }
  if (dokkanCategories.length === 0) dokkanCategories.push("Earth-Bred Fighters");

  // Dokkan Links
  const dokkanLinks: string[] = ["Fierce Battle"];
  if (legendsTags.includes("Saiyan") || legendsTags.includes("Hybrid Saiyan")) {
    dokkanLinks.push("Prepared for Battle", "Saiyan Warrior Race");
  }
  if (legendsTags.includes("God Ki")) dokkanLinks.push("Godly Power");
  if (legendsTags.includes("Fusion Warrior")) dokkanLinks.push("Fused Fighter");
  if (dokkanCategories.includes("Kamehameha")) dokkanLinks.push("Kamehameha");
  if (isVillain) dokkanLinks.push("Big Bad Bosses", "Nightmare");
  else dokkanLinks.push("Shocking Speed", "Z Fighters");

  return {
    episode,
    alignment,
    legendsTags: Array.from(new Set(legendsTags)),
    dokkanCategories: Array.from(new Set(dokkanCategories)),
    dokkanLinks: Array.from(new Set(dokkanLinks)).slice(0, 7),
  };
}

/**
 * Returns the complete Dragon Ball Legends roster:
 * Flagship meta units (with resolved CDN artworks) + ALL characters from `bot.db_characters`!
 */
export async function buildFullLegendsRoster(): Promise<LegendsUnit[]> {
  const [charsRes, artworks] = await Promise.all([
    db
      .execute(sql`
        SELECT id, slug, name, race, image
        FROM bot.db_characters
        ORDER BY CASE WHEN COALESCE(image, '') <> '' THEN 0 ELSE 1 END, id ASC
      `)
      .catch(() => []),
    resolveGameUnitArtworks(LEGENDS_ROSTER),
  ]);

  const curated: LegendsUnit[] = LEGENDS_ROSTER.map((u) => ({
    ...u,
    imageUrl: artworks[u.id] ?? u.imageUrl,
  }));

  const chars = toRows<CharRow>(charsRes);
  const existingIds = new Set(curated.map((u) => u.id));
  const extra: LegendsUnit[] = [];

  for (const c of chars) {
    const slugClean = (c.slug ?? `c-${c.id}`).toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
    const id = `db-dbl-${slugClean}`.slice(0, 62);
    if (existingIds.has(id)) continue;
    existingIds.add(id);

    const prof = inferCharacterProfile(c.name, c.race);
    const elem = ELEM_CYCLE[c.id % ELEM_CYCLE.length]!;
    const role = ROLE_CYCLE[c.id % ROLE_CYCLE.length]!;
    const hasImg = Boolean(c.image && c.image.trim().length > 0);
    const rarity = hasImg && c.id % 3 !== 0 ? "SP" : "EX";
    const basePower = rarity === "SP" ? 82 + (c.id % 8) : 74 + (c.id % 7);

    extra.push({
      id,
      name: c.name,
      subtitle: `${rarity === "SP" ? "Sparking" : "Extreme"} · ${c.race ?? "Univers Dragon Ball"}`,
      episode: prof.episode,
      rarity,
      element: elem,
      role,
      tier: rarity === "SP" ? "S" : "A",
      basePower,
      tags: prof.legendsTags,
      zAbilityTags: prof.legendsTags.slice(0, 2),
      zAbilityBasePct: rarity === "SP" ? 28 : 22,
      zenkaiEligible: rarity === "SP" && c.id % 4 === 0,
      zenkaiBuffElement: rarity === "SP" && c.id % 4 === 0 ? elem : undefined,
      zenkaiBuffTag: rarity === "SP" && c.id % 4 === 0 ? prof.legendsTags[0] : undefined,
      wikiSlug: c.slug ?? undefined,
      imageUrl: c.image ? (assetUrl(c.image) ?? undefined) : undefined,
    });
  }

  return [...curated, ...extra];
}

/**
 * Returns the complete Dragon Ball Z: Dokkan Battle roster:
 * Flagship meta LR/TUR units (with resolved CDN artworks) + ALL characters from `bot.db_characters`!
 */
export async function buildFullDokkanRoster(): Promise<DokkanUnit[]> {
  const [charsRes, artworks] = await Promise.all([
    db
      .execute(sql`
        SELECT id, slug, name, race, image
        FROM bot.db_characters
        ORDER BY CASE WHEN COALESCE(image, '') <> '' THEN 0 ELSE 1 END, id ASC
      `)
      .catch(() => []),
    resolveGameUnitArtworks(DOKKAN_ROSTER),
  ]);

  const curated: DokkanUnit[] = DOKKAN_ROSTER.map((u) => ({
    ...u,
    imageUrl: artworks[u.id] ?? u.imageUrl,
  }));

  const chars = toRows<CharRow>(charsRes);
  const existingIds = new Set(curated.map((u) => u.id));
  const extra: DokkanUnit[] = [];

  for (const c of chars) {
    const slugClean = (c.slug ?? `c-${c.id}`).toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
    const id = `db-dok-${slugClean}`.slice(0, 62);
    if (existingIds.has(id)) continue;
    existingIds.add(id);

    const prof = inferCharacterProfile(c.name, c.race);
    const type = DOKKAN_TYPE_CYCLE[c.id % DOKKAN_TYPE_CYCLE.length]!;
    const isLr = c.id % 7 === 0;
    const basePower = isLr ? 87 + (c.id % 5) : 78 + (c.id % 8);

    extra.push({
      id,
      name: c.name,
      subtitle: `${isLr ? "LR" : "TUR"} · ${c.race ?? "Univers Dragon Ball"}`,
      saga: prof.episode,
      rarity: isLr ? "LR" : "TUR",
      type,
      alignment: prof.alignment,
      tier: isLr ? "S+" : "A",
      basePower,
      leaderCategories: prof.dokkanCategories.slice(0, 2),
      bonusCategories: prof.dokkanCategories.slice(2, 3),
      categories: prof.dokkanCategories,
      links: prof.dokkanLinks,
      ezaAvailable: c.id % 3 === 0,
      wikiSlug: c.slug ?? undefined,
      imageUrl: c.image ? (assetUrl(c.image) ?? undefined) : undefined,
    });
  }

  return [...curated, ...extra];
}
