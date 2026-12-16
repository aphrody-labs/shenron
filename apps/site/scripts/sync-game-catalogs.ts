// SPDX-License-Identifier: Apache-2.0
/**
 * Syncs the complete Dragon Ball Legends (fr.dblegends.net) and Dokkan Battle (dokkanbattle.net)
 * official catalogues (characters, equipments, artworks, French tags & sagas) into
 * `apps/site/public/data/{legends,dokkan}-catalog.json`.
 *
 * Usage:
 *   bun run apps/site/scripts/sync-game-catalogs.ts
 *   bun run apps/site/scripts/sync-game-catalogs.ts --cache-dir <dir>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const cacheIdx = args.indexOf("--cache-dir");
const cacheDir = cacheIdx >= 0 ? args[cacheIdx + 1] : null;

async function loadPage(url: string, cacheFile: string): Promise<string> {
  if (cacheDir) {
    return readFileSync(resolve(cacheDir, cacheFile), "utf8");
  }
  const res = await fetch(url, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return await res.text();
}

function decodeHtml(s: string): string {
  return s
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function buildLegendsCatalog() {
  const [charsHtml, eqHtml, suppHtml] = await Promise.all([
    loadPage("https://fr.dblegends.net/characters", "dbl-characters.html"),
    loadPage("https://fr.dblegends.net/equipment", "dbl-equipment.html"),
    fetch("https://fr.dblegends.net/supporters", {
      headers: { "user-agent": "Mozilla/5.0" },
    })
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => ""),
  ]);

  // 1. Parse official French episodes & tags from <script id="picks">
  const picksMatch = charsHtml.match(/<script[^>]+id="picks"[^>]*>([\s\S]*?)<\/script>/i);
  const picks = picksMatch?.[1]
    ? (JSON.parse(picksMatch[1]) as {
        tr?: [number, string, string][];
        ep: [number, string, string][];
        tg: [number, string, string][];
      })
    : { tr: [], ep: [], tg: [] };

  const trById = new Map<number, string>();
  const traitCounts = new Map<string, number>();
  for (const [id, label] of picks.tr ?? []) {
    trById.set(id, label);
  }

  const epById = new Map<number, string>();
  const episodes: string[] = [];
  for (const [id, label] of picks.ep) {
    epById.set(id, label);
    episodes.push(label);
  }

  const tgById = new Map<number, string>();
  const tagCounts = new Map<string, number>();
  for (const [id, label] of picks.tg) {
    tgById.set(id, label);
  }

  // 2. Parse ALL 722 official Legends characters from DOM anchors
  const anchorRe = /<a\s+href="character\/(\d+)"[^>]*class="chara-list[^"]*"([\s\S]*?)<\/a>/gi;
  const units: Array<{
    id: string;
    numId: number;
    dblCode: string;
    name: string;
    subtitle: string;
    episode: string;
    rarity: "ULTRA" | "LL" | "SP" | "EX" | "HE";
    element: "RED" | "YEL" | "PUR" | "GRN" | "BLU";
    tagElement?: "RED" | "YEL" | "PUR" | "GRN" | "BLU";
    role: "Melee" | "Ranged" | "Defense" | "Support";
    tier: "Z+" | "Z" | "S+" | "S" | "A" | "B";
    basePower: number;
    releaseIndex: number;
    tags: string[];
    traits: string[];
    tagIds: number[];
    zAbilityTags: string[];
    zAbilityBasePct: number;
    zenkaiEligible: boolean;
    zenkaiBuffElement?: "RED" | "YEL" | "PUR" | "GRN" | "BLU";
    zenkaiBuffTag?: string;
    imageUrl: string;
    tagImageUrl?: string;
    isTagSwitch?: boolean;
    sourceUrl: string;
  }> = [];

  const VALID_ELEMS = new Set(["RED", "YEL", "PUR", "GRN", "BLU"]);
  const ROLES: readonly ("Melee" | "Ranged" | "Defense" | "Support")[] = [
    "Melee",
    "Ranged",
    "Defense",
    "Support",
  ];

  const seenIds = new Set<number>();
  let idx = 0;
  for (const m of charsHtml.matchAll(anchorRe)) {
    const numId = Number(m[1]);
    if (!Number.isFinite(numId) || seenIds.has(numId)) continue;
    seenIds.add(numId);
    const chunk = m[2] ?? "";

    const getAttr = (attr: string) => {
      const am = chunk.match(new RegExp(`${attr}="([^"]*)"`, "i"));
      return am?.[1] ? decodeHtml(am[1]) : "";
    };

    const name = getAttr("data-charaname") || `Personnage #${numId}`;
    const rawElem = getAttr("data-element").toUpperCase();
    const rawTagElem = getAttr("data-tagelement").toUpperCase();
    const element = (VALID_ELEMS.has(rawElem) ? rawElem : "RED") as
      | "RED"
      | "YEL"
      | "PUR"
      | "GRN"
      | "BLU";
    const tagElement = VALID_ELEMS.has(rawTagElem)
      ? (rawTagElem as "RED" | "YEL" | "PUR" | "GRN" | "BLU")
      : undefined;

    const rawRarity = getAttr("data-rarity").toUpperCase();
    const isLf = getAttr("data-lf") === "1";
    const zenkaiEligible = getAttr("data-zenkai") === "1";

    let rarity: "ULTRA" | "LL" | "SP" | "EX" | "HE" = "SP";
    if (rawRarity === "ULTRA") rarity = "ULTRA";
    else if (rawRarity === "LEGEND" || isLf) rarity = "LL";
    else if (rawRarity === "EXTREME") rarity = "EX";
    else if (rawRarity === "HERO") rarity = "HE";

    const codeMatch = chunk.match(/title="(DBL[^"]+)"/i);
    const dblCode = codeMatch?.[1] ?? `DBL-${numId}`;

    const imgMatches = [...chunk.matchAll(/src="([^"]*card_icons\/[^"]+)"/gi)].map(
      (im) => im[1] ?? "",
    );
    const toAbs = (rel: string) =>
      rel
        ? rel.startsWith("http")
          ? rel
          : `https://fr.dblegends.net${rel.startsWith("/") ? "" : "/"}${rel}`
        : "";
    const imageUrl = toAbs(imgMatches[0] ?? "");
    const tagImageUrl = imgMatches[1] ? toAbs(imgMatches[1]) : undefined;
    const isTagSwitch = chunk.includes("cicon-tag") || Boolean(tagElement);

    const rawTagIds = getAttr("data-tags")
      .split(/\s+/)
      .filter(Boolean)
      .map(Number)
      .filter((n) => Number.isFinite(n));

    let episode = "Exclusif au jeu";
    const tags: string[] = [];
    const traits: string[] = [];
    for (const tid of rawTagIds) {
      if (epById.has(tid)) {
        episode = epById.get(tid)!;
      } else if (trById.has(tid)) {
        const label = trById.get(tid)!;
        if (!traits.includes(label)) {
          traits.push(label);
          traitCounts.set(label, (traitCounts.get(label) ?? 0) + 1);
        }
      } else if (tgById.has(tid)) {
        const label = tgById.get(tid)!;
        if (!tags.includes(label)) {
          tags.push(label);
          tagCounts.set(label, (tagCounts.get(label) ?? 0) + 1);
        }
      }
    }
    if (tags.length === 0) tags.push("Univers Dragon Ball");

    // Recent releases (lower idx / higher numId) get higher basePower & tier
    const recencyBonus = Math.max(0, Math.round((1 - idx / 750) * 14));
    let basePower = 72 + recencyBonus;
    if (rarity === "ULTRA") basePower = Math.min(100, 86 + recencyBonus);
    else if (rarity === "LL") basePower = Math.min(99, 82 + recencyBonus);
    else if (rarity === "SP") basePower = Math.min(94, 75 + recencyBonus);
    else if (rarity === "EX") basePower = Math.min(82, 65 + Math.round(recencyBonus * 0.6));
    else basePower = Math.min(72, 56 + Math.round(recencyBonus * 0.5));
    if (zenkaiEligible) basePower = Math.min(98, basePower + 5);

    const tier: "Z+" | "Z" | "S+" | "S" | "A" | "B" =
      basePower >= 96
        ? "Z+"
        : basePower >= 91
          ? "Z"
          : basePower >= 86
            ? "S+"
            : basePower >= 80
              ? "S"
              : basePower >= 70
                ? "A"
                : "B";

    const subtitleParts = [dblCode];
    if (rawRarity === "LEGEND") subtitleParts.push("LEGENDS LIMITED");
    if (tagElement) subtitleParts.push(`Tag ${element}/${tagElement}`);
    if (zenkaiEligible) subtitleParts.push("Zenkai");

    units.push({
      id: `dbl-${numId}`,
      numId,
      dblCode,
      name,
      subtitle: subtitleParts.join(" · "),
      episode,
      rarity,
      element,
      ...(tagElement ? { tagElement } : {}),
      role: ROLES[numId % ROLES.length]!,
      tier,
      basePower,
      releaseIndex: idx,
      tags,
      traits,
      tagIds: rawTagIds,
      zAbilityTags: tags.slice(0, 3),
      zAbilityBasePct:
        rarity === "ULTRA"
          ? 38
          : rarity === "LL"
            ? 34
            : rarity === "SP"
              ? 30
              : rarity === "EX"
                ? 24
                : 18,
      zenkaiEligible,
      ...(zenkaiEligible ? { zenkaiBuffElement: element, zenkaiBuffTag: tags[0] } : {}),
      imageUrl,
      ...(tagImageUrl ? { tagImageUrl } : {}),
      ...(isTagSwitch ? { isTagSwitch: true } : {}),
      sourceUrl: `https://fr.dblegends.net/character/${numId}`,
    });
    idx++;
  }

  // 2b. Parse ALL official Supporters from fr.dblegends.net/supporters
  const suppRe = /<a\s+href="\/supporter\/(\d+)"[^>]*class="chara-list[^"]*"([\s\S]*?)<\/a>/gi;
  for (const m of suppHtml.matchAll(suppRe)) {
    const numId = Number(m[1]);
    if (!Number.isFinite(numId) || seenIds.has(numId)) continue;
    seenIds.add(numId);
    const chunk = m[2] ?? "";
    const nameM = chunk.match(/data-name="([^"]+)"/i);
    const cardM = chunk.match(/data-card="([^"]+)"/i);
    const imgM = chunk.match(/src="([^"]*card_icons\/[^"]+)"/i);
    const name = decodeHtml(nameM?.[1] ?? `Supporter #${numId}`);
    const dblCode = decodeHtml(cardM?.[1] ?? `DBL-SUP-${numId}`);
    const imageUrl = imgM?.[1] ?? "";
    units.push({
      id: `dbl-sup-${numId}`,
      numId,
      dblCode,
      name,
      subtitle: `${dblCode} · Supporter`,
      episode: "Exclusif au jeu",
      rarity: "SP",
      element: "YEL",
      role: "Support",
      tier: "S",
      basePower: 84,
      releaseIndex: 999,
      tags: ["Supporter"],
      traits: [],
      tagIds: [],
      zAbilityTags: ["Supporter"],
      zAbilityBasePct: 28,
      zenkaiEligible: false,
      imageUrl,
      sourceUrl: `https://fr.dblegends.net/supporter/${numId}`,
    });
  }

  // 3. Parse official Legends Equipments from <script id="eqdata"> + DOM titles
  const eqDataMatch = eqHtml.match(/<script[^>]+id="eqdata"[^>]*>([\s\S]*?)<\/script>/i);
  const eqData = eqDataMatch?.[1]
    ? (JSON.parse(eqDataMatch[1]) as {
        items: [
          number,
          number,
          number,
          number,
          number[][],
          number[],
          number,
          number,
          number,
          number,
          number,
          number,
        ][];
        conds: Record<string, string>;
        effects: [string, number][];
        rar: Record<string, string>;
      })
    : { items: [], conds: {}, effects: [], rar: {} };

  const eqNameById = new Map<number, string>();
  const eqAnchorRe = /<a\s+href="\/equip\/(\d+)"[^>]*title="([^"]+)"/gi;
  for (const m of eqHtml.matchAll(eqAnchorRe)) {
    eqNameById.set(Number(m[1]), decodeHtml(m[2] ?? ""));
  }

  // Keep high-value equipments (Platinum=5, Unique=4, Gold=3, Event=6) — sorted by rarity & recency
  const equipments: Array<{
    id: string;
    numId: number;
    name: string;
    grade: "Unique" | "Awakened" | "Gold";
    iconUrl: string;
    requirementLabel: string;
    condGroups: number[][];
    hpPct: number;
    strikeAtkPct: number;
    blastAtkPct: number;
    strikeDefPct: number;
    blastDefPct: number;
  }> = [];

  for (const item of eqData.items) {
    const [eqId, , aw, , condGroups, effIdxList, , , , , rar] = item;
    // Skip Iron/Bronze/Silver (rar 0, 1, 2) to keep payload lean and competitive
    if (rar < 3) continue;
    const name = eqNameById.get(eqId) ?? `Équipement #${eqId}`;
    const grade: "Unique" | "Awakened" | "Gold" =
      rar === 4 || rar === 5 ? "Unique" : aw ? "Awakened" : "Gold";

    const condLabels = (condGroups ?? [])
      .map((g) => g.map((cid) => eqData.conds[String(cid)] ?? `#${cid}`).join(" + "))
      .filter(Boolean);
    const requirementLabel = condLabels.length > 0 ? condLabels.slice(0, 2).join(" / ") : "Tous";

    // Infer stat bonuses from official effect labels
    let hpPct = 0;
    let strikeAtkPct = 0;
    let blastAtkPct = 0;
    let strikeDefPct = 0;
    let blastDefPct = 0;
    const mult = grade === "Unique" ? 1.25 : grade === "Awakened" ? 1.15 : 1.0;

    for (const ei of effIdxList ?? []) {
      const effName = norm(eqData.effects[ei]?.[0] ?? "");
      if (effName.includes("sante") || effName.includes("pv")) hpPct += Math.round(10 * mult);
      if (effName.includes("attaque physique")) strikeAtkPct += Math.round(24 * mult);
      if (effName.includes("attaque d energie") || effName.includes("attaque energie")) {
        blastAtkPct += Math.round(24 * mult);
      }
      if (effName.includes("defense physique")) strikeDefPct += Math.round(22 * mult);
      if (effName.includes("defense d energie") || effName.includes("defense energie")) {
        blastDefPct += Math.round(22 * mult);
      }
    }
    if (hpPct + strikeAtkPct + blastAtkPct + strikeDefPct + blastDefPct === 0) {
      strikeAtkPct = Math.round(18 * mult);
      blastAtkPct = Math.round(18 * mult);
      strikeDefPct = Math.round(16 * mult);
      blastDefPct = Math.round(16 * mult);
    }

    equipments.push({
      id: `eq-${eqId}`,
      numId: eqId,
      name,
      grade,
      iconUrl: `https://fr.dblegends.net/assets/equips/EqIco_${eqId}.webp`,
      requirementLabel,
      condGroups: condGroups ?? [],
      hpPct: Math.min(18, hpPct),
      strikeAtkPct: Math.min(38, strikeAtkPct),
      blastAtkPct: Math.min(38, blastAtkPct),
      strikeDefPct: Math.min(35, strikeDefPct),
      blastDefPct: Math.min(35, blastDefPct),
    });
  }

  const topTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).map(([label]) => label);

  const topTraits = [...traitCounts.entries()].sort((a, b) => b[1] - a[1]).map(([label]) => label);

  return {
    source: "https://fr.dblegends.net",
    updatedAt: new Date().toISOString(),
    episodes,
    tags: topTags,
    traits: topTraits,
    units,
    equipments,
  };
}

function inferDokkanMeta(name: string, alignment: "Super" | "Extreme") {
  const n = norm(name);
  let saga = "Saga Saiyan (Z)";
  if (/(daima|gomah|glorio|tamagami|mini)/.test(n)) saga = "Dragon Ball Daima";
  else if (/(beast|gamma|orange piccolo|cell max|super hero)/.test(n)) saga = "Film : Super Hero";
  else if (
    /(ultra instinct|jiren|toppo|dyspo|kale|caulifla|kefla|hit|cabba|universe 7|god toppo|beerus|whis)/.test(
      n,
    )
  ) {
    saga = "Saga Survie de l'Univers";
  } else if (/(zamasu|goku black|rose|future|mai|vegito blue|trunks teen future)/.test(n)) {
    saga = "Saga Futur (DBS)";
  } else if (
    /(buu|boo|majin|gotenks|vegito|super vegito|videl|dabura|babidi|hercule|uub|ultimate gohan)/.test(
      n,
    )
  ) {
    saga = "Saga Boo (Z)";
  } else if (
    /(cell|android 16|android 17|android 18|android 19|android 20|super saiyan 2 gohan|trunks teen)/.test(
      n,
    )
  ) {
    saga = "Saga Cell (Z)";
  } else if (
    /(frieza|freezer|ginyu|recoome|burter|jeice|guldo|zarbon|dodoria|nail|bardock|namek|king cold)/.test(
      n,
    )
  ) {
    saga = "Saga Freezer (Z)";
  } else if (/(gt|super saiyan 4|ssj4|baby|omega|syn shenron|nouva|eis|pan gt|super 17)/.test(n)) {
    saga = "Dragon Ball GT";
  } else if (
    /(broly|gogeta|cooler|janemba|bojack|boujack|tapion|hirudegarn|turles|slug|garlic|android 13|pikkon|paikuhan)/.test(
      n,
    )
  ) {
    saga =
      /(super saiyan god ss|blue|full power)/.test(n) && /broly|gogeta/.test(n)
        ? "Film : Broly"
        : "Films (Z)";
  } else if (
    /(youth|kid|demon king piccolo|tao|pilaf|bulma|master roshi|roshi|tien|yamcha|krillin|23rd)/.test(
      n,
    )
  ) {
    saga = "Dragon Ball (Origine)";
  }

  const categories: string[] = [];
  if (
    /(goku|vegeta|broly|bardock|raditz|nappa|cabba|kale|caulifla|turles|saiyan)/.test(n) &&
    !/(gohan|trunks|goten|pan|gotenks|black|zamasu)/.test(n)
  ) {
    categories.push("Pure Saiyans");
  }
  if (/(gohan|trunks|goten|pan|gotenks|bra)/.test(n)) categories.push("Hybrid Saiyans");
  if (
    /(super saiyan 2|super saiyan 3|super saiyan 4|super saiyan god|blue|ultra instinct|beast|rose)/.test(
      n,
    )
  ) {
    categories.push("Power Beyond Super Saiyan");
  }
  if (/(god|blue|ultra instinct|beerus|whis|zamasu|rose|kai|supreme kai)/.test(n)) {
    categories.push("Realm of Gods");
  }
  if (/(gogeta|gotenks|kefla|fusion)/.test(n)) categories.push("Fusion");
  if (/(vegito|vegetto|zamasu|kefla)/.test(n)) categories.push("Potara");
  if (/(frieza|freezer|cooler|king cold|chilled|frost)/.test(n))
    categories.push("Wicked Bloodline");
  if (/(cell|buu|boo|android|gamma|baby|janemba|hirudegarn)/.test(n)) {
    categories.push("Artificial Life Forms");
  }
  if (saga === "Saga Boo (Z)") categories.push("Majin Buu Saga");
  if (saga === "Saga Futur (DBS)") categories.push("Future Saga");
  if (saga === "Saga Survie de l'Univers") categories.push("Representatives of Universe 7");
  if (saga === "Films (Z)" || saga === "Film : Broly" || saga === "Film : Super Hero") {
    categories.push(alignment === "Super" ? "Movie Heroes" : "Movie Bosses");
  }
  if (/(goku|gohan|goten|krillin|roshi|cell|buu|gogeta|vegito)/.test(n)) {
    categories.push("Kamehameha");
  }
  if (alignment === "Super") {
    categories.push("Earth-Bred Fighters");
    if (
      saga === "Film : Super Hero" ||
      saga === "Saga Survie de l'Univers" ||
      saga === "Film : Broly"
    ) {
      categories.push("Super Heroes");
    }
  } else {
    categories.push("Uncontrollable Power");
  }

  const links: string[] = ["Fierce Battle"];
  if (/(super saiyan)/.test(n)) links.push("Super Saiyan", "Golden Warrior");
  if (categories.includes("Pure Saiyans") || categories.includes("Hybrid Saiyans")) {
    links.push("Prepared for Battle", "Saiyan Warrior Race");
  }
  if (categories.includes("Realm of Gods")) links.push("Godly Power");
  if (categories.includes("Fusion") || categories.includes("Potara")) links.push("Fused Fighter");
  if (categories.includes("Kamehameha")) links.push("Kamehameha");
  if (alignment === "Extreme") links.push("Big Bad Bosses", "Nightmare");
  else links.push("Shocking Speed");

  return {
    saga,
    categories: Array.from(new Set(categories)),
    links: Array.from(new Set(links)).slice(0, 7),
  };
}

async function fetchPool<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = Array.from<R>({ length: items.length });
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]!);
    }
  });
  await Promise.all(runners);
  return results;
}

async function fetchOfficialDokkanTaxonomies() {
  const [catsIndexHtml, linksIndexHtml, gachasIndexHtml] = await Promise.all([
    fetch("https://dokkanbattle.net/categories", { headers: { "user-agent": "Mozilla/5.0" } })
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => ""),
    fetch("https://dokkanbattle.net/links", { headers: { "user-agent": "Mozilla/5.0" } })
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => ""),
    fetch("https://dokkanbattle.net/gachas", { headers: { "user-agent": "Mozilla/5.0" } })
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => ""),
  ]);

  const catPaths = [
    ...new Set([...catsIndexHtml.matchAll(/href="(\/category\/\d+)"/gi)].map((m) => m[1]!)),
  ];
  const linkPaths = [
    ...new Set([...linksIndexHtml.matchAll(/href="(\/link\/\d+)"/gi)].map((m) => m[1]!)),
  ];
  const gachaPaths = [
    ...new Set([...gachasIndexHtml.matchAll(/href="(\/gacha\/\d+)"/gi)].map((m) => m[1]!)),
  ].slice(0, 140);

  const catsByCard = new Map<number, string[]>();
  const allCategoryNames: string[] = [];

  await fetchPool(catPaths, 12, async (path) => {
    try {
      const r = await fetch(`https://dokkanbattle.net${path}`, {
        headers: { "user-agent": "Mozilla/5.0" },
      });
      if (!r.ok) return;
      const h = await r.text();
      const rawTitle = h
        .match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
        ?.replace(/<[^>]+>/g, "")
        .trim();
      if (!rawTitle) return;
      const title = decodeHtml(rawTitle);
      allCategoryNames.push(title);
      const cids = [...new Set([...h.matchAll(/\/card\/(\d+)/g)].map((m) => Number(m[1])))];
      for (const cid of cids) {
        const arr = catsByCard.get(cid);
        if (arr) arr.push(title);
        else catsByCard.set(cid, [title]);
      }
    } catch {
      // ignore individual fetch error
    }
  });

  const linksByCard = new Map<number, string[]>();
  const allLinkNames: string[] = [];

  await fetchPool(linkPaths, 12, async (path) => {
    try {
      const r = await fetch(`https://dokkanbattle.net${path}`, {
        headers: { "user-agent": "Mozilla/5.0" },
      });
      if (!r.ok) return;
      const h = await r.text();
      const rawTitle = h
        .match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
        ?.replace(/<[^>]+>/g, "")
        .trim();
      if (!rawTitle) return;
      const title = decodeHtml(rawTitle);
      allLinkNames.push(title);
      const cids = [...new Set([...h.matchAll(/\/card\/(\d+)/g)].map((m) => Number(m[1])))];
      for (const cid of cids) {
        const arr = linksByCard.get(cid);
        if (arr) arr.push(title);
        else linksByCard.set(cid, [title]);
      }
    } catch {
      // ignore
    }
  });

  const bannersByCard = new Map<number, Array<{ id: number; name: string; date?: string }>>();
  await fetchPool(gachaPaths, 12, async (path) => {
    try {
      const r = await fetch(`https://dokkanbattle.net${path}`, {
        headers: { "user-agent": "Mozilla/5.0" },
      });
      if (!r.ok) return;
      const h = await r.text();
      const gid = Number(path.split("/").pop());
      const rawTitle =
        h
          .match(/<title>([\s\S]*?)<\/title>/i)?.[1]
          ?.replace(/\s*-\s*Dokkan Battle Database.*$/i, "")
          .trim() ?? `Portail #${gid}`;
      const name = decodeHtml(rawTitle);
      const dateMatch = h.match(/20\d{2}-\d{2}-\d{2}/);
      const date = dateMatch?.[0];
      const cids = [...new Set([...h.matchAll(/\/card\/(\d+)/g)].map((m) => Number(m[1])))];
      for (const cid of cids) {
        const arr = bannersByCard.get(cid) ?? [];
        if (arr.length < 12) {
          arr.push({ id: gid, name, ...(date ? { date } : {}) });
          bannersByCard.set(cid, arr);
        }
      }
    } catch {
      // ignore
    }
  });

  return {
    allCategories: [...new Set(allCategoryNames)].sort((a, b) => a.localeCompare(b, "en")),
    allLinks: [...new Set(allLinkNames)].sort((a, b) => a.localeCompare(b, "en")),
    catsByCard,
    linksByCard,
    bannersByCard,
  };
}

async function buildDokkanCatalog() {
  const [html, jpHtml, taxo] = await Promise.all([
    loadPage("https://dokkanbattle.net/cards", "dokkan-cards.html"),
    fetch("https://jp.dokkanbattle.net/cards", {
      headers: { "user-agent": "Mozilla/5.0" },
    })
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => ""),
    fetchOfficialDokkanTaxonomies(),
  ]);
  const match = html.match(/window\.DK_CARDS\s*=\s*(\[[\s\S]*?\]);/);
  if (!match?.[1]) throw new Error("window.DK_CARDS not found on dokkanbattle.net/cards");

  const globalCards = JSON.parse(match[1]) as Array<{
    id: number;
    name: string;
    rarity_n: number;
    element: number;
    eza: number;
    seza: number;
  }>;

  const jpMatch = jpHtml.match(/window\.DK_CARDS\s*=\s*(\[[\s\S]*?\]);/);
  const jpCards = jpMatch?.[1] ? (JSON.parse(jpMatch[1]) as typeof globalCards) : [];
  const seenIds = new Set(globalCards.map((c) => c.id));
  const rawCards = [...globalCards, ...jpCards.filter((c) => !seenIds.has(c.id))];

  const TYPES: readonly ("AGL" | "TEQ" | "INT" | "STR" | "PHY")[] = [
    "AGL",
    "TEQ",
    "INT",
    "STR",
    "PHY",
  ];

  const units = rawCards.map((c, idx) => {
    const type = TYPES[c.element % 10] ?? "AGL";
    const klass = Math.floor(c.element / 10);
    const alignment: "Super" | "Extreme" = klass === 2 ? "Extreme" : "Super";
    const rarity: "LR" | "TUR" = c.rarity_n >= 5 ? "LR" : "TUR";
    const meta = inferDokkanMeta(c.name, alignment);

    const recencyBonus = Math.max(0, Math.round((1 - idx / Math.max(1, rawCards.length)) * 12));
    let basePower = (rarity === "LR" ? 84 : 76) + recencyBonus;
    if (c.eza) basePower += 3;
    if (c.seza) basePower += 4;
    basePower = Math.min(100, basePower);

    const tier: "Z+" | "Z" | "S+" | "S" | "A" | "B" =
      basePower >= 96
        ? "Z+"
        : basePower >= 91
          ? "Z"
          : basePower >= 86
            ? "S+"
            : basePower >= 80
              ? "S"
              : basePower >= 72
                ? "A"
                : "B";

    const thumbBaseId = Math.floor(c.id / 10) * 10;
    const subtitleParts = [
      rarity === "LR" ? "LR" : "TUR",
      alignment === "Super" ? "Super" : "Extrême",
      type,
    ];
    if (c.seza) subtitleParts.push("Super EZA");
    else if (c.eza) subtitleParts.push("EZA");

    const officialCats = taxo.catsByCard.get(c.id);
    const officialLinks = taxo.linksByCard.get(c.id);
    const mergedCats =
      officialCats && officialCats.length > 0 ? Array.from(new Set(officialCats)) : meta.categories;
    const mergedLinks =
      officialLinks && officialLinks.length > 0
        ? Array.from(new Set(officialLinks)).slice(0, 7)
        : rarity === "LR"
          ? Array.from(new Set([...meta.links.slice(0, 6), "Legendary Power"]))
          : meta.links;
    const cardBanners = taxo.bannersByCard.get(c.id);

    return {
      id: `dk-${c.id}`,
      cardId: c.id,
      name: c.name,
      subtitle: subtitleParts.join(" · "),
      saga: meta.saga,
      rarity,
      type,
      alignment,
      tier,
      basePower,
      leaderCategories: mergedCats.slice(0, 3),
      bonusCategories: mergedCats.slice(3, 5),
      categories: mergedCats,
      links: mergedLinks,
      ...(cardBanners && cardBanners.length > 0 ? { banners: cardBanners } : {}),
      ezaAvailable: Boolean(c.eza),
      sezaAvailable: Boolean(c.seza),
      imageUrl: `https://dokkanbattle.net/assets/character/thumb/card_${thumbBaseId}_thumb.webp`,
      fallbackImageUrl: `https://dokkanbattle.net/assets/character/thumb/card_${c.id}_thumb.webp`,
      sourceUrl: `https://dokkanbattle.net/card/${c.id}`,
    };
  });

  return {
    source: "https://dokkanbattle.net",
    updatedAt: new Date().toISOString(),
    categories: taxo.allCategories,
    links: taxo.allLinks,
    units,
  };
}

const outDir = resolve(import.meta.dir, "../public/data");
mkdirSync(outDir, { recursive: true });

const [legends, dokkan] = await Promise.all([buildLegendsCatalog(), buildDokkanCatalog()]);
const legendsPath = resolve(outDir, "legends-catalog.json");
const dokkanPath = resolve(outDir, "dokkan-catalog.json");

writeFileSync(legendsPath, JSON.stringify(legends));
writeFileSync(dokkanPath, JSON.stringify(dokkan));

console.log(
  `[sync-game-catalogs] Legends: ${legends.units.length} units, ${legends.equipments.length} equipments, ${legends.episodes.length} episodes -> ${legendsPath}`,
);
console.log(`[sync-game-catalogs] Dokkan:  ${dokkan.units.length} cards -> ${dokkanPath}`);
