// SPDX-License-Identifier: Apache-2.0
/**
 * Shared gameplay extras for Dragon Ball Legends & Dokkan Battle:
 * - Shareable Team URL encoding/decoding
 * - Branded PNG Team Card Exporter (Canvas 2D)
 * - PvP Counter-Team IA (Legends) & Red/Blue Zone Boss Counter-Team IA (Dokkan)
 * - Box Upgrade Advisors (Multi-Z Power, Link Leveling, Dokkan Coins)
 */
import {
  LEGENDS_ELEMENTS,
  analyzeLegendsTeam,
  effectiveLegendsPower,
  recommendBestEquipmentsForUnit,
  type LegendsElement,
  type LegendsEquipmentDef,
  type LegendsEquippedSlot,
  type LegendsOwnedEntry,
  type LegendsTeamAnalysis,
  type LegendsUnit,
} from "@/lib/legends-data";
import {
  DOKKAN_TYPES,
  analyzeDokkanTeam,
  effectiveDokkanPower,
  leaderBoostPct,
  recommendSupportMemory,
  type DokkanOwnedEntry,
  type DokkanTeamAnalysis,
  type DokkanType,
  type DokkanUnit,
} from "@/lib/dokkan-data";

export interface SharedTeamPayload {
  name: string;
  slots: (string | null)[];
  memoryId?: string | null;
}

const SEARCH_ALIASES: ReadonlyArray<readonly string[]> = [
  ["freezer", "frieza", "frizer"],
  ["boo", "buu", "majin buu", "majin boo"],
  ["petit boo", "kid buu", "boo petit", "buu kid"],
  ["super boo", "super buu"],
  ["vegetto", "vegito", "bejito"],
  ["gogeta", "gojeta"],
  ["krilin", "krillin", "kuririn"],
  ["tenshinhan", "tien"],
  ["chaozu", "chiaotzu"],
  ["c 17", "c17", "android 17", "android #17", "cyborg 17"],
  ["c 18", "c18", "android 18", "android #18", "cyborg 18"],
  ["c 16", "c16", "android 16", "android #16", "cyborg 16"],
  ["c 13", "c13", "android 13", "android #13", "cyborg 13"],
  ["c 21", "c21", "android 21", "android #21", "cyborg 21"],
  ["ssj4", "ss4", "super saiyan 4"],
  ["ssj3", "ss3", "super saiyan 3"],
  ["ssj2", "ss2", "super saiyan 2"],
  ["ssj", "ss1", "super saiyan"],
  ["ssg", "ssjg", "super saiyan god", "super saiyan divin"],
  ["ssb", "ssgss", "ssj blue", "super saiyan blue", "super saiyan god ss", "super saiyan divin ss"],
  ["ui", "migatte", "ultra instinct", "signe de l ultra instinct"],
  ["mui", "mastered ultra instinct", "ultra instinct maitrise"],
  ["ue", "ultra ego"],
  ["beast", "gohan beast", "bestial"],
  ["tortue geniale", "master roshi", "roshi", "kame sennin"],
  ["thales", "turles"],
  ["sangoku", "son goku", "goku"],
  ["sangohan", "son gohan", "gohan"],
  ["sangoten", "son goten", "goten"],
  ["mister satan", "mr satan", "hercule", "satan"],
  ["bojack", "boujack"],
  ["paikuhan", "pikkon"],
  ["li shenron", "omega shenron", "yi shenron"],
  ["cooler", "coola"],
  ["zamasu", "zamas"],
  ["goku black", "black goku", "black rose"],
  ["rose", "super saiyan rose"],
  ["lf", "ll", "legends limited"],
  ["ul", "ultra"],
  ["zlr", "ztur", "eza", "z battle"],
  ["seza", "super eza"],
  ["agi", "agl"],
  ["tec", "teq"],
  ["pui", "str"],
  ["end", "phy"],
  ["rouge", "red", "rou"],
  ["jaune", "yel", "jau"],
  ["violet", "pur", "vio"],
  ["vert", "grn", "ver"],
  ["bleu", "blu", "ble"],
  ["saiyan pur", "pure saiyans"],
  ["saiyan metis", "hybrid saiyans"],
  ["divin", "ki divin", "realm of gods", "god ki"],
  ["heros des films", "movie heroes", "saga des films"],
  ["boss des films", "movie bosses"],
  ["famille de goku", "famille goku", "goku s family", "son family"],
  ["famille de vegeta", "lignee royale vegeta", "vegeta s family"],
  ["lignee diabolique", "armee de freezer", "wicked bloodline"],
  ["survie de l univers", "universal survival saga", "tournoi du pouvoir"],
  ["saga de boo", "majin buu saga", "saga boo"],
  ["saga du futur", "future saga", "saga futur"],
  ["guerrier fusionne", "fused fighters", "fusion"],
  ["potalas", "potara"],
  ["forme geante", "giant form"],
  ["transformation fortifiante", "transformation boost"],
  ["pouvoir des voeux", "power of wishes"],
  ["heros super", "super heroes"],
  ["boss super", "super bosses"],
  ["combattants de la terre", "earth bred fighters"],
];

function normText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9#]+/g, " ")
    .trim();
}

function isOneEditAway(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      if (++edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else {
        i++;
        j++;
      }
    }
  }
  return true;
}

function tokenMatchesHaystack(token: string, h: string, hWords: string[]): boolean {
  if (h.includes(token)) return true;
  if (token.length >= 5) {
    for (const w of hWords) {
      if (w.length >= 4 && isOneEditAway(token, w)) return true;
    }
  }
  return false;
}

function expandTokenAliases(token: string): string[] {
  const alts = new Set<string>([token]);
  for (const group of SEARCH_ALIASES) {
    if (group.includes(token)) {
      for (const alt of group) alts.add(alt);
    }
  }
  return [...alts];
}

/**
 * Computes a relevance score (>= 0 means match, -1 means no match) for Dragon Ball queries.
 * Supports multi-word FR <-> EN aliases simultaneously ("goku ssj4", "freezer golden",
 * "petit boo", "c17", "agi", "saiyan pur") plus light typo tolerance.
 */
export function scoreGameSearch(
  query: string,
  primaryName: string,
  secondaryHaystack = "",
): number {
  const q = normText(query);
  if (!q) return 0;

  const pNorm = normText(primaryName);
  const fullNorm = secondaryHaystack ? `${pNorm} ${normText(secondaryHaystack)}` : pNorm;

  // Fast exact / prefix / substring hits on primary name
  if (pNorm === q) return 1000;
  if (pNorm.startsWith(q)) return 850;
  if (pNorm.includes(q)) return 700;

  // Check phrase-level alias matches first (e.g. "super saiyan 4", "saiyan pur", "petit boo")
  const phraseVariants = new Set<string>([q]);
  for (const group of SEARCH_ALIASES) {
    for (const term of group) {
      if (term.includes(" ") && q.includes(term)) {
        for (const alt of group) {
          phraseVariants.add(q.replace(term, alt));
        }
      }
    }
  }

  for (const variant of phraseVariants) {
    if (pNorm.includes(variant)) return 650;
    if (fullNorm.includes(variant)) return 450;
  }

  // Multi-token expansion: EVERY query token (or one of its FR<->EN aliases) must match
  const tokens = q.split(" ").filter(Boolean);
  if (tokens.length === 0) return 0;

  const pWords = pNorm.split(" ").filter(Boolean);
  const fullWords = fullNorm.split(" ").filter(Boolean);

  let score = 0;
  for (const tok of tokens) {
    const alts = expandTokenAliases(tok);
    let bestTokScore = -1;
    for (const alt of alts) {
      const subTokens = alt.split(" ").filter(Boolean);
      if (subTokens.every((st) => tokenMatchesHaystack(st, pNorm, pWords))) {
        bestTokScore = Math.max(bestTokScore, alt === tok ? 140 : 120);
      } else if (subTokens.every((st) => tokenMatchesHaystack(st, fullNorm, fullWords))) {
        bestTokScore = Math.max(bestTokScore, alt === tok ? 70 : 55);
      }
    }
    if (bestTokScore < 0) return -1;
    score += bestTokScore;
  }

  return score;
}

/**
 * Accent-insensitive FR <-> EN Dragon Ball search matcher so French queries
 * ("Freezer", "Boo", "Vegetto", "C-17", "Krilin", "SSJ4", "Saiyan pur") find both FR and EN cards.
 */
export function matchesGameSearch(query: string, haystack: string): boolean {
  return scoreGameSearch(query, haystack) >= 0;
}

export function encodeTeamShare(payload: SharedTeamPayload): string {
  try {
    const json = JSON.stringify({
      n: payload.name.slice(0, 40),
      s: payload.slots.slice(0, 6),
      ...(payload.memoryId ? { m: payload.memoryId } : {}),
    });
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  } catch {
    return "";
  }
}

export function decodeTeamShare(param: string | null | undefined): SharedTeamPayload | null {
  if (!param || param.length > 600) return null;
  try {
    const padded =
      param.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((param.length + 3) % 4);
    const bin = atob(padded);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      n?: unknown;
      s?: unknown;
      m?: unknown;
    };
    if (!Array.isArray(parsed.s)) return null;
    const rawSlots: unknown[] = parsed.s;
    const slots = Array.from({ length: 6 }, (_, i) => {
      const v = rawSlots[i];
      return typeof v === "string" && /^[a-z0-9_-]{2,64}$/.test(v) ? v : null;
    });
    return {
      name:
        typeof parsed.n === "string" && parsed.n.trim()
          ? parsed.n.trim().slice(0, 48)
          : "Équipe partagée",
      slots,
      memoryId: typeof parsed.m === "string" ? parsed.m : null,
    };
  } catch {
    return null;
  }
}

function loadImageSafe(src?: string): Promise<HTMLImageElement | null> {
  if (!src || typeof Image === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), 3500);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    const isExternal = src.startsWith("https://");
    img.src = isExternal ? `/api/games/art-proxy?url=${encodeURIComponent(src)}` : src;
  });
}

/**
 * Generates and downloads a crisp 1200x460 e-sport PNG team card with REAL official artworks & element/type orbs.
 */
export async function exportTeamBannerPng(opts: {
  game: "legends" | "dokkan";
  teamName: string;
  headlineMetric: string;
  subMetric: string;
  cards: Array<{
    slotLabel: string;
    name: string;
    badge: string;
    starsText: string;
    statLine: string;
    accentColor: string;
    imageUrl?: string;
    orbUrl?: string;
  }>;
}): Promise<void> {
  if (typeof document === "undefined") return;
  const W = 1200;
  const H = 460;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Preload all 6 artworks + orbs in parallel
  const loadedArts = await Promise.all(
    opts.cards.slice(0, 6).map(async (c) => ({
      art: await loadImageSafe(c?.imageUrl),
      orb: await loadImageSafe(c?.orbUrl),
    })),
  );

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  if (opts.game === "legends") {
    bg.addColorStop(0, "#121026");
    bg.addColorStop(0.55, "#0b1122");
    bg.addColorStop(1, "#1c102d");
  } else {
    bg.addColorStop(0, "#240e16");
    bg.addColorStop(0.55, "#111322");
    bg.addColorStop(1, "#22150e");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Top accent bar
  ctx.fillStyle = opts.game === "legends" ? "#fbbf24" : "#ef4444";
  ctx.fillRect(0, 0, W, 6);

  // Header
  ctx.fillStyle = opts.game === "legends" ? "#fbbf24" : "#f87171";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText(
    opts.game === "legends"
      ? "DRAGON BALL LEGENDS · CARTE D'ÉQUIPE · DRAGONBALLFR.COM"
      : "DOKKAN BATTLE · CARTE D'ÉQUIPE · DRAGONBALLFR.COM",
    36,
    38,
  );

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 30px system-ui, sans-serif";
  ctx.fillText(opts.teamName.slice(0, 42), 36, 76);

  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(opts.headlineMetric, W - 36, 50);
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.fillText(opts.subMetric, W - 36, 74);
  ctx.textAlign = "left";

  // 6 Square artwork cards in a single row
  const padX = 36;
  const gap = 14;
  const cardSize = Math.floor((W - padX * 2 - gap * 5) / 6); // 176px square
  const cardH = cardSize + 84;
  const startY = 104;

  for (let i = 0; i < 6; i++) {
    const c = opts.cards[i];
    const media = loadedArts[i];
    const x = padX + i * (cardSize + gap);
    const y = startY;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, cardSize, cardH, 14);
    ctx.clip();

    // Base fill
    ctx.fillStyle = "#0e1322";
    ctx.fillRect(x, y, cardSize, cardH);

    // Real character artwork in top square!
    if (media?.art) {
      const iw = media.art.naturalWidth || 1;
      const ih = media.art.naturalHeight || 1;
      const scale = Math.max(cardSize / iw, cardSize / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = x + (cardSize - dw) / 2;
      const dy = y + (cardSize - dh) * 0.2;
      ctx.drawImage(media.art, dx, dy, dw, dh);

      // Subtle bottom fade over artwork
      const fade = ctx.createLinearGradient(x, y + cardSize * 0.45, x, y + cardSize);
      fade.addColorStop(0, "rgba(10,14,26,0)");
      fade.addColorStop(1, "rgba(10,14,26,0.96)");
      ctx.fillStyle = fade;
      ctx.fillRect(x, y + cardSize * 0.45, cardSize, cardSize * 0.55);
    }

    if (c) {
      // Slot pill top-left
      ctx.fillStyle =
        i === 0 ? (opts.game === "legends" ? "#fbbf24" : "#ef4444") : "rgba(0,0,0,0.72)";
      ctx.beginPath();
      ctx.roundRect(x + 8, y + 8, 66, 20, 6);
      ctx.fill();
      ctx.fillStyle = i === 0 ? (opts.game === "legends" ? "#09090b" : "#ffffff") : "#e2e8f0";
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.fillText(c.slotLabel, x + 14, y + 21);

      // Official Element/Type Orb top-right
      if (media?.orb) {
        ctx.drawImage(media.orb, x + cardSize - 36, y + 6, 30, 30);
      } else {
        ctx.fillStyle = c.accentColor;
        ctx.font = "bold 11px system-ui, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(c.badge, x + cardSize - 10, y + 22);
        ctx.textAlign = "left";
      }

      // Stars row on artwork bottom
      ctx.fillStyle = c.starsText.includes("R") ? "#fb7185" : "#facc15";
      ctx.font = "bold 13px system-ui, sans-serif";
      ctx.fillText(c.starsText, x + 10, y + cardSize - 8);

      // Footer info box
      ctx.fillStyle = "#0a0e1a";
      ctx.fillRect(x, y + cardSize, cardSize, cardH - cardSize);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 13px system-ui, sans-serif";
      const words = c.name.split(" ");
      let line1 = "";
      let line2 = "";
      for (const w of words) {
        if ((line1 + " " + w).trim().length <= 18) line1 = (line1 + " " + w).trim();
        else line2 = (line2 + " " + w).trim();
      }
      ctx.fillText(line1, x + 10, y + cardSize + 22);
      if (line2) ctx.fillText(line2.slice(0, 19), x + 10, y + cardSize + 39);

      ctx.fillStyle = "#6ee7b7";
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.fillText(c.statLine, x + 10, y + cardH - 12);
    }

    ctx.restore();

    // Card border
    ctx.strokeStyle =
      i === 0 ? (opts.game === "legends" ? "#fbbf24" : "#ef4444") : "rgba(255,255,255,0.22)";
    ctx.lineWidth = i === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, cardSize, cardH, 14);
    ctx.stroke();
  }

  // Footer watermark
  ctx.fillStyle = "rgba(255,255,255,0.48)";
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.fillText("dragonballfr.com — QG Dragon Ball Legends & Dokkan Battle", 36, H - 18);

  const link = document.createElement("a");
  link.download = `dbfr-${opts.game}-${
    opts.teamName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 24) || "team"
  }.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

/* ===========================
 * LEGENDS COUNTER-TEAM ENGINE
 * =========================== */

/** Element that BEATS the given enemy element in Dragon Ball Legends. */
export function counterElementFor(enemyElem: LegendsElement): LegendsElement {
  const entries = Object.entries(LEGENDS_ELEMENTS) as Array<
    [LegendsElement, { beats: LegendsElement }]
  >;
  const hit = entries.find(([, cfg]) => cfg.beats === enemyElem);
  return hit ? hit[0] : "RED";
}

export function buildLegendsCounterTeam(
  enemyIds: string[],
  owned: Record<string, LegendsOwnedEntry>,
  roster: readonly LegendsUnit[],
  equipPool: readonly LegendsEquipmentDef[],
): {
  slotIds: string[];
  analysis: LegendsTeamAnalysis;
  recommendedEquips: Record<string, LegendsEquippedSlot[]>;
  reasons: string[];
  usedFallback: boolean;
} {
  const unitLookup = Object.fromEntries(roster.map((u) => [u.id, u]));
  const equipLookup = Object.fromEntries(equipPool.map((e) => [e.id, e]));
  const enemies = enemyIds.map((id) => unitLookup[id]).filter((u): u is LegendsUnit => Boolean(u));
  const wantedElems = enemies.map((e) => counterElementFor(e.element));

  const ownedUnits = roster.filter((u) => Boolean(owned[u.id]));
  const usedFallback = ownedUnits.length < 6;
  const pool = (usedFallback ? [...roster].slice(0, 120) : ownedUnits).sort(
    (a, b) => effectiveLegendsPower(b, owned[b.id]) - effectiveLegendsPower(a, owned[a.id]),
  );

  const core: LegendsUnit[] = [];
  for (const wEl of wantedElems) {
    const pick = pool.find((u) => u.element === wEl && !core.includes(u));
    if (pick) core.push(pick);
  }
  for (const u of pool) {
    if (core.length >= 3) break;
    if (!core.includes(u)) core.push(u);
  }

  // Pick 3 bench units maximizing Zenkai & Z-Ability for the counter core
  const remaining = pool.filter((u) => !core.includes(u));
  const bench = remaining
    .map((u) => {
      let sc = (owned[u.id]?.stars ?? 6) * 4;
      for (const c of core) {
        if (u.zAbilityTags.some((t) => c.tags.includes(t))) sc += 45;
        if (
          u.zenkaiEligible &&
          u.zenkaiBuffElement === c.element &&
          u.zenkaiBuffTag &&
          c.tags.includes(u.zenkaiBuffTag)
        ) {
          sc += 180;
        }
      }
      return { u, sc };
    })
    .sort((a, b) => b.sc - a.sc)
    .slice(0, 3)
    .map((x) => x.u);

  const slotIds = [...core, ...bench].slice(0, 6).map((u) => u.id);
  const analysis = analyzeLegendsTeam(slotIds, owned, unitLookup, equipLookup);
  const recommendedEquips: Record<string, LegendsEquippedSlot[]> = {};
  for (const id of slotIds) {
    const u = unitLookup[id];
    if (u) recommendedEquips[id] = recommendBestEquipmentsForUnit(u, equipPool);
  }

  const reasons = enemies.map((en, idx) => {
    const counter = core[idx];
    const needed = counterElementFor(en.element);
    return counter
      ? `Contre ${en.name} (${en.element}) → ${counter.name} (${counter.element}${counter.element === needed ? " — Avantage couleur !" : ""}).`
      : `Contre ${en.name} (${en.element}) : recommande un combattant ${needed}.`;
  });
  reasons.push(
    `Bonus Capacité : ${analysis.abilityBonusPct.toLocaleString("fr-FR")} % · ${analysis.zenkaiBuffCount} buff(s) Zenkai actifs.`,
  );

  return { slotIds, analysis, recommendedEquips, reasons, usedFallback };
}

/* ===========================
 * DOKKAN BOSSES & COUNTER IA
 * =========================== */

export interface DokkanBossDef {
  id: string;
  name: string;
  event: string;
  finalType: DokkanType;
  counterType: DokkanType;
  difficulty: "Suprême" | "Blue Zone" | "Red Zone";
  gimmick: string;
}

export const DOKKAN_BOSSES: readonly DokkanBossDef[] = [
  {
    id: "boss-gogeta-blue",
    name: "Gogeta Super Saiyan Blue",
    event: "Blue Zone · Spectacle Suprême",
    finalType: "PHY",
    counterType: "STR",
    difficulty: "Blue Zone",
    gimmick:
      "AoE massif & annulation d'esquive en phase finale — privilégie PUI (STR) + Garde/Réduction.",
  },
  {
    id: "boss-beast-gohan",
    name: "Son Gohan (Beast)",
    event: "Blue Zone · Bataille Finale",
    finalType: "STR",
    counterType: "AGL",
    difficulty: "Suprême",
    gimmick:
      "Lock de rotation & Spé dévastatrice — privilégie AGI (AGL) et persos avec Esquive/Garde.",
  },
  {
    id: "boss-cell-max",
    name: "Cell Max (Déchaîné)",
    event: "Bataille Suprême · Super Hero",
    finalType: "TEQ",
    counterType: "INT",
    difficulty: "Suprême",
    gimmick: "Double Attaque Spéciale par tour — privilégie INT et tanks Tour 1.",
  },
  {
    id: "boss-zamasu-fusion",
    name: "Fusion Zamasu (Corrompu)",
    event: "Red Zone · Futur Désespéré",
    finalType: "INT",
    counterType: "PHY",
    difficulty: "Red Zone",
    gimmick: "AoE dès le Tour 1 — privilégie END (PHY) et unités qui tankent avant d'attaquer.",
  },
  {
    id: "boss-kid-buu",
    name: "Boo (Petit) — Red Zone",
    event: "Red Zone · Saga Boo",
    finalType: "INT",
    counterType: "PHY",
    difficulty: "Red Zone",
    gimmick:
      "Annule les Spé Ki & monte en ATQ à chaque coup — privilégie END (PHY) et Spé Physiques.",
  },
  {
    id: "boss-broly-movie",
    name: "Broly Super Saiyan Puissance Max",
    event: "Red Zone · Boss des Films",
    finalType: "AGL",
    counterType: "TEQ",
    difficulty: "Red Zone",
    gimmick:
      "Annule l'esquive tout le combat — privilégie TEC (TEQ) avec réduction de dégâts pure.",
  },
];

export function buildDokkanCounterTeam(
  boss: DokkanBossDef,
  owned: Record<string, DokkanOwnedEntry>,
  roster: readonly DokkanUnit[],
): {
  slotIds: string[];
  recommendedMemoryId: string;
  analysis: DokkanTeamAnalysis;
  reasons: string[];
  usedFallback: boolean;
} {
  const unitMap = Object.fromEntries(roster.map((u) => [u.id, u]));
  const ownedUnits = roster.filter((u) => Boolean(owned[u.id]));
  const usedFallback = ownedUnits.length < 6;
  const pool = usedFallback ? [...roster].slice(0, 80) : ownedUnits;

  const candidateLeaders = [...pool]
    .sort((a, b) => effectiveDokkanPower(b, owned[b.id]) - effectiveDokkanPower(a, owned[a.id]))
    .slice(0, 30);

  let bestSlots = pool.slice(0, 6).map((u) => u.id);
  let bestObj = -1e9;
  let bestMem = recommendSupportMemory(pool.slice(0, 6));
  let bestAnalysis = analyzeDokkanTeam(bestSlots, owned, unitMap, bestMem.id);

  for (const leader of candidateLeaders) {
    const allies = pool
      .filter((u) => u.id !== leader.id)
      .map((u) => {
        const boost = leaderBoostPct(leader, u);
        const typeBonus = u.type === boss.counterType ? 140 : u.type === boss.finalType ? 25 : 0;
        const pwr = effectiveDokkanPower(u, owned[u.id]);
        return { u, score: boost * 2.2 + pwr * 2.0 + typeBonus };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((x) => x.u);

    const team = [leader, ...allies];
    if (team.length < 6) continue;
    const slots = team.map((u) => u.id);
    const mem = recommendSupportMemory(team);
    const analysis = analyzeDokkanTeam(slots, owned, unitMap, mem.id);
    const counterCount = team.filter((u) => u.type === boss.counterType).length;
    const obj = analysis.totalScore + counterCount * 110;
    if (obj > bestObj) {
      bestObj = obj;
      bestSlots = slots;
      bestMem = mem;
      bestAnalysis = analysis;
    }
  }

  const counterUnits = bestSlots
    .map((id) => unitMap[id])
    .filter((u): u is DokkanUnit => Boolean(u && u.type === boss.counterType));

  const reasons = [
    `Boss ciblé : ${boss.name} (${DOKKAN_TYPES[boss.finalType].label}) — Avantage type recherché : ${DOKKAN_TYPES[boss.counterType].label}.`,
    `${counterUnits.length} unité(s) ${DOKKAN_TYPES[boss.counterType].label} dans l'équipe : ${counterUnits.map((u) => u.name).join(", ") || "couverture mixte garde/réduction"}.`,
    `Couverture Leader : ${bestAnalysis.covered200}/6 à 200 % · PV totaux estimés : ${bestAnalysis.totalTeamHp.toLocaleString("fr-FR")}.`,
    `Mémoire conseillée : ${bestMem.name}.`,
  ];

  return {
    slotIds: bestSlots,
    recommendedMemoryId: bestMem.id,
    analysis: bestAnalysis,
    reasons,
    usedFallback,
  };
}

/* ===========================
 * BOX UPGRADE ADVISORS
 * =========================== */

export interface BoxAdviceItem {
  title: string;
  detail: string;
  tag: string;
}

export function getLegendsBoxAdvice(
  owned: Record<string, LegendsOwnedEntry>,
  unitMap: Record<string, LegendsUnit>,
): BoxAdviceItem[] {
  const items: BoxAdviceItem[] = [];
  const entries = Object.entries(owned)
    .map(([id, entry]) => ({ unit: unitMap[id], entry }))
    .filter((x): x is { unit: LegendsUnit; entry: LegendsOwnedEntry } => Boolean(x.unit))
    .sort((a, b) => b.unit.basePower - a.unit.basePower);

  for (const { unit, entry } of entries) {
    if (items.length >= 4) break;
    if (unit.rarity !== "ULTRA" && entry.stars === 5) {
      items.push({
        tag: "Multi-Pouvoir Z",
        title: `${unit.name} (5★ → 6★)`,
        detail: "1 étoile restante pour débloquer sa Capacité Z III (+double buff de tags).",
      });
    } else if (unit.zenkaiEligible && entry.stars === 6) {
      items.push({
        tag: "Palier Zenkai",
        title: `${unit.name} (6★ → 7★)`,
        detail: "Passe-le 7★ pour activer son Éveil Zenkai VII et booster toute ta couleur.",
      });
    } else if (unit.rarity !== "ULTRA" && entry.stars === 8) {
      items.push({
        tag: "Pic de Stats",
        title: `${unit.name} (8★ → 9★)`,
        detail: "Le palier 9★ (2★ rouges) offre le plus gros bond de stats brutes du jeu (+13 %).",
      });
    } else if (unit.zenkaiEligible && entry.stars >= 7 && entry.zenkai < 7) {
      items.push({
        tag: "Zenkai Rush",
        title: `${unit.name} (Z${entry.zenkai} → Z7)`,
        detail: "Complète son Zenkai VII pour débloquer ses 2 passifs uniques et son buff de banc.",
      });
    }
  }

  // Color gap check
  const counts: Record<LegendsElement, number> = { RED: 0, YEL: 0, PUR: 0, GRN: 0, BLU: 0 };
  for (const { unit } of entries) counts[unit.element] += 1;
  if (entries.length >= 6) {
    const weakest = (Object.entries(counts) as [LegendsElement, number][]).sort(
      (a, b) => a[1] - b[1],
    )[0];
    if (weakest) {
      items.push({
        tag: "Couverture",
        title: `Couleur la plus faible : ${weakest[0]} (${weakest[1]} unité${weakest[1] > 1 ? "s" : ""})`,
        detail: `Privilégie les prochains portails avec une tête d'affiche ${weakest[0]} pour équilibrer ta Box.`,
      });
    }
  }

  return items;
}

export function getDokkanBoxAdvice(
  owned: Record<string, DokkanOwnedEntry>,
  unitMap: Record<string, DokkanUnit>,
  fullRoster: readonly DokkanUnit[],
): BoxAdviceItem[] {
  const items: BoxAdviceItem[] = [];
  const entries = Object.entries(owned)
    .map(([id, entry]) => ({ unit: unitMap[id], entry }))
    .filter((x): x is { unit: DokkanUnit; entry: DokkanOwnedEntry } => Boolean(x.unit))
    .sort((a, b) => b.unit.basePower - a.unit.basePower);

  // Link Leveling priority
  for (const { unit, entry } of entries) {
    if (items.length >= 3) break;
    if (entry.linkLevel < 10 && unit.basePower >= 88) {
      items.push({
        tag: "Link Leveling",
        title: `${unit.name} (LL ${entry.linkLevel} → 10)`,
        detail:
          "Prioritaire en farm de liens : Big Bad Bosses / Fierce Battle / Ki +2 au niveau 10.",
      });
    } else if (unit.ezaAvailable && !entry.eza) {
      items.push({
        tag: "ZLR / EZA",
        title: `${unit.name} — EZA disponible`,
        detail: "Fais son Éveil Z Suprême pour booster massivement ses stats et son passif.",
      });
    }
  }

  // Missing top LR / Leader (Dokkan Coins recommendation)
  const missingTop = fullRoster.filter((u) => !owned[u.id] && u.rarity === "LR").slice(0, 2);
  for (const m of missingTop) {
    items.push({
      tag: "Pièces Dokkan",
      title: `Cible prioritaire : ${m.name}`,
      detail: `Carte LR ${DOKKAN_TYPES[m.type].label} absente de ta Box — excellente cible en Pièces Rouges / Cyan.`,
    });
  }

  return items.slice(0, 5);
}
