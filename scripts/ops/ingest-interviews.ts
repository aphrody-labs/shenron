#!/usr/bin/env bun
/**
 * Idempotent ingestion of verified Dragon Ball Japanese interviews into PostgreSQL
 * (`bot.db_databooks` & `public.canon_references`) with official cover mirroring to R2.
 *
 * Usage:
 *   bun scripts/ops/ingest-interviews.ts --self-test
 *   bun scripts/ops/ingest-interviews.ts --dry-run
 *   bun scripts/ops/ingest-interviews.ts --apply
 */

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { request as httpsRequest } from "node:https";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { SQL } from "bun";

const DEFAULT_SITE_URL = "https://dragonballfr.com";
const DEFAULT_CDN_BASE = "https://cdn.dragonballfr.com";
const R2_BUCKET = "shenron-cdn";
const DEFAULT_CORPUS_DIR = resolve(process.cwd(), "data/catalogues/japanese-interviews");

export interface ParsedMdInterview {
  sourceId: string;
  title: string;
  publicationDate: string | null;
  publishedAtUnix: number | null;
  sourceUrl: string;
  participants: string[];
  bodyMarkdown: string;
}

export interface PrintTranscriptUnit {
  unitId: string;
  sourceFile: string;
  documentTitle: string;
  year: number | null;
  pageLabel: string;
  pageNumber: number | null;
  participants: string[];
  markdown: string;
  targetBookId: number | null;
  coverFallbackBookId: number | null;
  dossierKey: string | null;
  dossierTitle: string | null;
  dossierAuthor: string | null;
  dossierYear: number | null;
  completenessOk: boolean;
}

export interface DatabookPageInput {
  number: number;
  text: string;
  image?: string;
}

export function cleanOfficialTitle(rawTitle: string): string {
  return rawTitle
    .replace(/^\[/, "")
    .replace(/\]｜\s*【公式】ドラゴンボールオフィシャルサイト$/, "")
    .replace(/｜\s*【公式】ドラゴンボールオフィシャルサイト$/, "")
    .trim();
}

export function parseOfficialMarkdown(sourceId: string, raw: string): ParsedMdInterview {
  const firstHeading = raw.match(/^#\s+(.+)$/m)?.[1] ?? sourceId;
  const publicationDate = raw.match(/^-\s*Date\s*:\s*(\d{4}-\d{2}-\d{2})/m)?.[1] ?? null;
  const sourceUrl = raw.match(/^-\s*Source\s*:\s*(https?:\/\/\S+)/m)?.[1]?.trim() ?? "";
  const participantsLine = raw.match(/^-\s*Participants\s*:\s*(.+)$/m)?.[1] ?? "";
  const participants = participantsLine
    .split(/[、,]/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && part !== "不明");
  const marker = "## Texte japonais extrait";
  const bodyIdx = raw.indexOf(marker);
  const bodyMarkdown = (bodyIdx >= 0 ? raw.slice(bodyIdx + marker.length) : raw).trim();
  const publishedAtUnix = publicationDate
    ? Math.floor(Date.parse(`${publicationDate}T00:00:00Z`) / 1000)
    : null;
  return {
    sourceId,
    title: cleanOfficialTitle(firstHeading),
    publicationDate,
    publishedAtUnix: Number.isFinite(publishedAtUnix) ? publishedAtUnix : null,
    sourceUrl,
    participants,
    bodyMarkdown,
  };
}

export function extractTextField(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value.map(extractTextField).filter(Boolean).join("\n");
  }
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.markdown === "string") return obj.markdown.trim();
    if (typeof obj.text === "string") return obj.text.trim();
    return Object.entries(obj)
      .filter(([k]) => k !== "kind")
      .map(([, v]) => extractTextField(v))
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

export function parseDbPages(
  raw: unknown,
): Array<{ number: number; text?: string; image?: string }> {
  let parsed = raw;
  for (let i = 0; i < 3 && typeof parsed === "string"; i++) {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }
  return Array.isArray(parsed) ? parsed : [];
}

export function normalizeForProbe(s: string): string {
  return s.replace(/[\s|#「」『』（）()\-[\]・、。！？!?,.:：—―…・＊※©]+/g, "");
}

export function extractSubstantiveProbes(markdown: string): string[] {
  const lines = markdown
    .split(/\r?\n/)
    .map((line) => line.replace(/^#+\s*/, "").trim())
    .filter((line) => line.length > 0 && !line.startsWith("©") && !line.startsWith("※"));
  const probes: string[] = [];
  for (const line of lines) {
    const n = normalizeForProbe(line);
    if (n.length >= 22 && !/^DRAGONBALL/i.test(n) && !/^INTERVIEW/i.test(n)) {
      probes.push(n.slice(0, 24));
    }
  }
  if (probes.length === 0) {
    const joined = normalizeForProbe(lines.join(""));
    if (joined.length >= 16) probes.push(joined.slice(0, 24));
  }
  return [...new Set(probes)].slice(0, 4);
}

export function extractCanonicalKeywords(
  parts: Array<string | null | undefined>,
  extra: string[],
): string[] {
  const tokens = new Set<string>(["interview", "entretien", "dragon ball", ...extra]);
  for (const part of parts) {
    if (!part) continue;
    for (const seg of part.split(/[\s,、・/×—–\-:;()（）「」『』[\]]+/)) {
      const cleaned = seg.trim().toLowerCase();
      if (cleaned.length >= 2 && cleaned.length <= 48) tokens.add(cleaned);
    }
  }
  return [...tokens].slice(0, 24);
}

export function computeCanonHash(row: {
  subject: string;
  keywords: string[];
  text: string;
  source: string;
  year: number | null;
  document: string;
  lang: string;
  href: string | null;
}): string {
  return createHash("sha256").update(JSON.stringify(row)).digest("hex");
}

function loadJsonlRows(path: string): Array<Record<string, unknown>> {
  return readFileSync(path, "utf8")
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

interface ManifestRecord {
  id: string;
  title: string;
  page?: number;
  pageRange?: string;
  participants?: string[];
  transcriptPath?: string;
  transcriptRow?: number;
  completeness?: string;
}

interface SidecarSpec {
  file: string;
  documentTitle: string;
  year: number | null;
  participants: string[];
  targetBookId: number | null;
  coverFallbackBookId: number | null;
  dossierKey: string | null;
  dossierTitle: string | null;
  dossierAuthor: string | null;
  pageNumbers?: number[];
}

const SIDECAR_SPECS: SidecarSpec[] = [
  {
    file: "30th-anniversary-toriyama-interview-body.jsonl",
    documentTitle: "30th Anniversary Super History Book — Akira Toriyama (pp. 88–93)",
    year: 2016,
    participants: ["Akira Toriyama", "鳥山明"],
    targetBookId: 27,
    coverFallbackBookId: 27,
    dossierKey: "30th-toriyama",
    dossierTitle: "30th Anniversary Super History Book — Interview d'Akira Toriyama",
    dossierAuthor: "Akira Toriyama",
    pageNumbers: [88, 89, 90, 91, 92, 93],
  },
  {
    file: "30th-anniversary-torishima-editor-interview-1-38-40.jsonl",
    documentTitle:
      "30th Anniversary Super History Book — Éditeurs #1 : Kazuhiko Torishima (pp. 38–40)",
    year: 2016,
    participants: ["Kazuhiko Torishima", "鳥嶋和彦"],
    targetBookId: 27,
    coverFallbackBookId: 27,
    dossierKey: "30th-editors",
    dossierTitle: "30th Anniversary Super History Book — Entretiens des anciens éditeurs (#1–#3)",
    dossierAuthor: "Torishima, Kondō & Takeda",
    pageNumbers: [38],
  },
  {
    file: "30th-anniversary-kondo-editor-interview-2-54-55.jsonl",
    documentTitle: "30th Anniversary Super History Book — Éditeurs #2 : Yū Kondō (pp. 54–55)",
    year: 2016,
    participants: ["Yū Kondō", "近藤裕"],
    targetBookId: 27,
    coverFallbackBookId: 27,
    dossierKey: "30th-editors",
    dossierTitle: "30th Anniversary Super History Book — Entretiens des anciens éditeurs (#1–#3)",
    dossierAuthor: "Torishima, Kondō & Takeda",
    pageNumbers: [54, 55],
  },
  {
    file: "30th-anniversary-takeda-editor-interview-3-70-71.jsonl",
    documentTitle: "30th Anniversary Super History Book — Éditeurs #3 : Fuyuto Takeda (pp. 70–71)",
    year: 2016,
    participants: ["Fuyuto Takeda", "武田冬門"],
    targetBookId: 27,
    coverFallbackBookId: 27,
    dossierKey: "30th-editors",
    dossierTitle: "30th Anniversary Super History Book — Entretiens des anciens éditeurs (#1–#3)",
    dossierAuthor: "Torishima, Kondō & Takeda",
    pageNumbers: [70],
  },
  {
    file: "30th-anniversary-morishita-124-125.jsonl",
    documentTitle: "30th Anniversary Super History Book — Kōzō Morishita (pp. 124–125)",
    year: 2016,
    participants: ["Kōzō Morishita", "森下孝三"],
    targetBookId: 27,
    coverFallbackBookId: 27,
    dossierKey: "30th-staff-cast",
    dossierTitle: "30th Anniversary Super History Book — Entretiens Animation, Voix & Créateurs",
    dossierAuthor: "Morishita, Nozawa, Yamamuro, Nakatsuru & Kido",
    pageNumbers: [124, 125],
  },
  {
    file: "30th-anniversary-nozawa-p128-129-visual.jsonl",
    documentTitle: "30th Anniversary Super History Book — Masako Nozawa (pp. 128–129)",
    year: 2016,
    participants: ["Masako Nozawa", "野沢雅子"],
    targetBookId: 27,
    coverFallbackBookId: 27,
    dossierKey: "30th-staff-cast",
    dossierTitle: "30th Anniversary Super History Book — Entretiens Animation, Voix & Créateurs",
    dossierAuthor: "Morishita, Nozawa, Yamamuro, Nakatsuru & Kido",
    pageNumbers: [128, 129],
  },
  {
    file: "30th-anniversary-yamamuro-140.full.jsonl",
    documentTitle: "30th Anniversary Super History Book — Tadayoshi Yamamuro (p. 140)",
    year: 2016,
    participants: ["Tadayoshi Yamamuro", "山室直儀"],
    targetBookId: 27,
    coverFallbackBookId: 27,
    dossierKey: "30th-staff-cast",
    dossierTitle: "30th Anniversary Super History Book — Entretiens Animation, Voix & Créateurs",
    dossierAuthor: "Morishita, Nozawa, Yamamuro, Nakatsuru & Kido",
    pageNumbers: [140],
  },
  {
    file: "30th-anniversary-nakatsuru-141.full.jsonl",
    documentTitle: "30th Anniversary Super History Book — Katsuyoshi Nakatsuru (p. 141)",
    year: 2016,
    participants: ["Katsuyoshi Nakatsuru", "中鶴勝祥"],
    targetBookId: 27,
    coverFallbackBookId: 27,
    dossierKey: "30th-staff-cast",
    dossierTitle: "30th Anniversary Super History Book — Entretiens Animation, Voix & Créateurs",
    dossierAuthor: "Morishita, Nozawa, Yamamuro, Nakatsuru & Kido",
    pageNumbers: [141],
  },
  {
    file: "30th-anniversary-kido-148-149.full.jsonl",
    documentTitle: "30th Anniversary Super History Book — Mutsumi Kido (pp. 148–149)",
    year: 2016,
    participants: ["Mutsumi Kido", "木戸睦"],
    targetBookId: 27,
    coverFallbackBookId: 27,
    dossierKey: "30th-staff-cast",
    dossierTitle: "30th Anniversary Super History Book — Entretiens Animation, Voix & Créateurs",
    dossierAuthor: "Morishita, Nozawa, Yamamuro, Nakatsuru & Kido",
    pageNumbers: [148],
  },
  {
    file: "30th-anniversary-creator-interview-197.jsonl",
    documentTitle: "30th Anniversary Super History Book — Sculpteurs & Créateurs (p. 197)",
    year: 2016,
    participants: ["Sculpteurs", "原型師"],
    targetBookId: 27,
    coverFallbackBookId: 27,
    dossierKey: "30th-staff-cast",
    dossierTitle: "30th Anniversary Super History Book — Entretiens Animation, Voix & Créateurs",
    dossierAuthor: "Morishita, Nozawa, Yamamuro, Nakatsuru & Kido",
    pageNumbers: [197],
  },
  {
    file: "jump-gold-selection-4-dragon-call-124-125.visual-review.jsonl",
    documentTitle: "Jump Gold Selection 4 — DRAGON CALL (8 membres du staff, pp. 124–125)",
    year: 1989,
    participants: ["Staff anime Dragon Ball Z"],
    targetBookId: 35,
    coverFallbackBookId: 35,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [124, 125],
  },
  {
    file: "jump-gold-selection-5-super-anime-roundtable-97-100.jsonl",
    documentTitle: "Jump Gold Selection 5 — Table ronde Super Anime (pp. 97–102)",
    year: 1991,
    participants: ["Akira Toriyama", "Takao Koyama", "Kōzō Morishita", "Masako Nozawa"],
    targetBookId: 34,
    coverFallbackBookId: 34,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [97, 98, 99, 100],
  },
  {
    file: "jump-gold-selection-5-super-anime-roundtable-p101-review.jsonl",
    documentTitle: "Jump Gold Selection 5 — Table ronde Super Anime (pp. 97–102)",
    year: 1991,
    participants: ["Akira Toriyama", "Takao Koyama", "Kōzō Morishita", "Masako Nozawa"],
    targetBookId: 34,
    coverFallbackBookId: 34,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [101],
  },
  {
    file: "jump-gold-selection-5-super-anime-roundtable-101-102.jsonl",
    documentTitle: "Jump Gold Selection 5 — Table ronde Super Anime (pp. 97–102)",
    year: 1991,
    participants: ["Akira Toriyama", "Takao Koyama", "Kōzō Morishita", "Masako Nozawa"],
    targetBookId: 34,
    coverFallbackBookId: 34,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [101, 102],
  },
  {
    file: "dragonball-son-goku-densetsu-90-95.jsonl",
    documentTitle: "TV Anime Guide: Son Goku Densetsu — Toriyama × Nakatsuru (pp. 90–95)",
    year: 2003,
    participants: ["Akira Toriyama", "Katsuyoshi Nakatsuru", "鳥山明", "中鶴勝祥"],
    targetBookId: 23,
    coverFallbackBookId: 23,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [90, 92, 94],
  },
  {
    file: "dragonball-son-goku-densetsu-96-101.visual-corrected.jsonl",
    documentTitle: "TV Anime Guide: Son Goku Densetsu — Toriyama × Nakatsuru (pp. 96–101)",
    year: 2003,
    participants: ["Akira Toriyama", "Katsuyoshi Nakatsuru", "鳥山明", "中鶴勝祥"],
    targetBookId: 23,
    coverFallbackBookId: 23,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [96, 98, 100],
  },
  {
    file: "dragonbook-movies-koyama-52-55.jsonl",
    documentTitle: "DragonBook Movies — Takao Koyama Q&A (pp. 52–55)",
    year: 2006,
    participants: ["Takao Koyama", "小山高生"],
    targetBookId: 81,
    coverFallbackBookId: 81,
    dossierKey: "dragonbook-movies-interviews",
    dossierTitle: "DragonBook Movies — Q&A Takao Koyama & Hironobu Kageyama",
    dossierAuthor: "Takao Koyama & Hironobu Kageyama",
    pageNumbers: [52, 54],
  },
  {
    file: "dragonbook-movies-kageyama-60-61.jsonl",
    documentTitle: "DragonBook Movies — Hironobu Kageyama BEST 3 (pp. 60–61)",
    year: 2006,
    participants: ["Hironobu Kageyama", "影山ヒロノブ"],
    targetBookId: 81,
    coverFallbackBookId: 81,
    dossierKey: "dragonbook-movies-interviews",
    dossierTitle: "DragonBook Movies — Q&A Takao Koyama & Hironobu Kageyama",
    dossierAuthor: "Takao Koyama & Hironobu Kageyama",
    pageNumbers: [60],
  },
  {
    file: "jump-ryu-road-to-jump-toriyama-pages-4-5.jsonl",
    documentTitle: "Jump Ryu! Vol.1 — Akira Toriyama (pp. 4–5)",
    year: 2016,
    participants: ["Akira Toriyama", "鳥山明"],
    targetBookId: 54,
    coverFallbackBookId: 54,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [4, 5],
  },
  {
    file: "jump-ryu-torishima-editor-interview-17.jsonl",
    documentTitle: "Jump Ryu! Vol.1 — Kazuhiko Torishima (p. 17)",
    year: 2016,
    participants: ["Kazuhiko Torishima", "鳥嶋和彦"],
    targetBookId: 54,
    coverFallbackBookId: 54,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [17],
  },
  {
    file: "animage-nozawa-mini-interview-1989-p46.jsonl",
    documentTitle: "Animage (1989) — Mini-entretien Masako Nozawa (p. 46)",
    year: 1989,
    participants: ["Masako Nozawa", "野沢雅子"],
    targetBookId: null,
    coverFallbackBookId: null,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [46],
  },
  {
    file: "vjump-2019-toriyama-broly-message-p83.jsonl",
    documentTitle: "V-Jump Février 2019 — Message d'Akira Toriyama (Broly, p. 83)",
    year: 2019,
    participants: ["Akira Toriyama", "鳥山明"],
    targetBookId: 120,
    coverFallbackBookId: 120,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [83],
  },
  {
    file: "vjump-2019-db-fighterz-pro-players-p340.jsonl",
    documentTitle: "V-Jump (2019) — Joueurs pro DBFZ (p. 340)",
    year: 2019,
    participants: ["Joueurs pro DBFZ"],
    targetBookId: 151,
    coverFallbackBookId: 151,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [340],
  },
  {
    file: "vjump-2024-daima-cast-comments.jsonl",
    documentTitle: "V-Jump Novembre 2024 — Commentaires du cast Dragon Ball DAIMA",
    year: 2024,
    participants: ["Masako Nozawa", "野沢雅子", "Cast Dragon Ball DAIMA"],
    targetBookId: 145,
    coverFallbackBookId: 145,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [1],
  },
  {
    file: "vjump-db-super-divers-p190-excerpt.jsonl",
    documentTitle: "V-Jump — Dragon Ball Super Divers : Entretien Kaneko × Nakagawa (pp. 190–191)",
    year: 2025,
    participants: ["Kaneko", "Nakagawa", "金子", "中川"],
    targetBookId: 144,
    coverFallbackBookId: 144,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [190, 191],
  },
  {
    file: "saikyo-jump-2018-jan-toriyama-saiyan-special-qa-116-117.jsonl",
    documentTitle:
      "Saikyō Jump (Janvier 2018) — Q&A Spécial Saiyans d'Akira Toriyama (pp. 116–117)",
    year: 2018,
    participants: ["Akira Toriyama", "鳥山明"],
    targetBookId: 45,
    coverFallbackBookId: 45,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [116],
  },
  {
    file: "saikyo-jump-2018-nov-nagatomo-p23.jsonl",
    documentTitle: "Saikyō Jump (Novembre 2018) — Entretien Yūto Nagatomo (p. 23)",
    year: 2018,
    participants: ["Yūto Nagatomo", "長友佑都"],
    targetBookId: 361,
    coverFallbackBookId: 361,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    pageNumbers: [23],
  },
  {
    file: "saikyo-jump-2023-sept-dragon-ball-gag-interview-p24.jsonl",
    documentTitle:
      "Saikyō Jump (Septembre 2023) — Interview Gags Dragon Ball (Iwai & Sunshine Ikezaki, p. 24)",
    year: 2023,
    participants: ["Yūki Iwai", "Sunshine Ikezaki", "イワイ", "サンシャイン池崎"],
    targetBookId: 362,
    coverFallbackBookId: 362,
    dossierKey: "saikyo-2023-gag",
    dossierTitle:
      "Saikyō Jump (Septembre 2023) — Interview Gags Dragon Ball (Iwai & Sunshine Ikezaki)",
    dossierAuthor: "Yūki Iwai & Sunshine Ikezaki",
    pageNumbers: [24],
  },
];

function resolveTargetForMainRow(rec: ManifestRecord): {
  targetBookId: number | null;
  coverFallbackBookId: number | null;
  dossierKey: string | null;
  dossierTitle: string | null;
  dossierAuthor: string | null;
  year: number | null;
} {
  const id = rec.id;
  if (id.includes("daizenshuu-1")) {
    return {
      targetBookId: 457,
      coverFallbackBookId: 1,
      dossierKey: null,
      dossierTitle: null,
      dossierAuthor: null,
      year: 1995,
    };
  }
  if (id.includes("daizenshuu-2")) {
    return {
      targetBookId: 2,
      coverFallbackBookId: 2,
      dossierKey: null,
      dossierTitle: null,
      dossierAuthor: null,
      year: 1995,
    };
  }
  if (id.includes("daizenshuu-3")) {
    return {
      targetBookId: 10,
      coverFallbackBookId: 10,
      dossierKey: null,
      dossierTitle: null,
      dossierAuthor: null,
      year: 1995,
    };
  }
  if (id.includes("daizenshuu-4")) {
    return {
      targetBookId: 3,
      coverFallbackBookId: 3,
      dossierKey: null,
      dossierTitle: null,
      dossierAuthor: null,
      year: 1995,
    };
  }
  if (id.includes("daizenshuu-5")) {
    return {
      targetBookId: 11,
      coverFallbackBookId: 11,
      dossierKey: null,
      dossierTitle: null,
      dossierAuthor: null,
      year: 1995,
    };
  }
  if (id.includes("daizenshuu-6")) {
    return {
      targetBookId: 12,
      coverFallbackBookId: 12,
      dossierKey: null,
      dossierTitle: null,
      dossierAuthor: null,
      year: 1995,
    };
  }
  if (id.includes("chozenshuu4")) {
    return {
      targetBookId: 19,
      coverFallbackBookId: 19,
      dossierKey: null,
      dossierTitle: null,
      dossierAuthor: null,
      year: 2013,
    };
  }
  if (id.includes("daima-special-booklet")) {
    return {
      targetBookId: 488,
      coverFallbackBookId: 488,
      dossierKey: null,
      dossierTitle: null,
      dossierAuthor: null,
      year: 2024,
    };
  }
  if (id.includes("daima-special-interview")) {
    return {
      targetBookId: null,
      coverFallbackBookId: null,
      dossierKey: null,
      dossierTitle: null,
      dossierAuthor: null,
      year: 2024,
    };
  }
  if (id.includes("maekawa-dragon-book")) {
    return {
      targetBookId: 62,
      coverFallbackBookId: 62,
      dossierKey: "gt-dragon-book-maekawa",
      dossierTitle: "Dragon Ball GT : Dragon Book — Entretien Atsushi Maekawa (p. 56)",
      dossierAuthor: "Atsushi Maekawa",
      year: 2005,
    };
  }
  return {
    targetBookId: null,
    coverFallbackBookId: null,
    dossierKey: null,
    dossierTitle: null,
    dossierAuthor: null,
    year: null,
  };
}

export function loadPrintUnits(corpusDir: string): PrintTranscriptUnit[] {
  const units: PrintTranscriptUnit[] = [];
  const coveredSidecarKeys = new Set<string>();

  for (const spec of SIDECAR_SPECS) {
    const filePath = join(corpusDir, spec.file);
    if (!existsSync(filePath)) continue;
    const rows = loadJsonlRows(filePath);
    for (let idx = 0; idx < rows.length; idx++) {
      // Skip jgs-5 p.101 in 101-102 when p101-review exists
      if (
        spec.file === "jump-gold-selection-5-super-anime-roundtable-101-102.jsonl" &&
        idx === 0 &&
        existsSync(
          join(corpusDir, "jump-gold-selection-5-super-anime-roundtable-p101-review.jsonl"),
        )
      ) {
        continue;
      }
      const md = extractTextField(rows[idx]?.text);
      if (!md || md.length < 40) continue;
      const pageNumber = spec.pageNumbers?.[idx] ?? null;
      const slugBase = spec.file.replace(/\.jsonl$/, "");
      coveredSidecarKeys.add(`${spec.file}#${idx + 1}`);
      units.push({
        unitId: `sidecar:${slugBase}:r${idx + 1}`,
        sourceFile: spec.file,
        documentTitle: spec.documentTitle,
        year: spec.year,
        pageLabel: pageNumber ? `p.${pageNumber}` : `extrait ${idx + 1}`,
        pageNumber,
        participants: spec.participants,
        markdown: md,
        targetBookId: spec.targetBookId,
        coverFallbackBookId: spec.coverFallbackBookId,
        dossierKey: spec.dossierKey,
        dossierTitle: spec.dossierTitle,
        dossierAuthor: spec.dossierAuthor,
        dossierYear: spec.year,
        completenessOk: true,
      });
    }
  }

  // Load main print-transcripts.jsonl entries that are NOT superseded by higher-quality SIDECAR_SPECS
  const manifestPath = join(corpusDir, "print-transcripts-manifest.json");
  const mainJsonlPath = join(corpusDir, "print-transcripts.jsonl");
  if (existsSync(manifestPath) && existsSync(mainJsonlPath)) {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      records: ManifestRecord[];
    };
    const mainRows = loadJsonlRows(mainJsonlPath);
    for (let idx = 0; idx < manifest.records.length; idx++) {
      const rec = manifest.records[idx];
      if (!rec || rec.id.includes("cho-gashuu")) continue;
      // Skip entries explicitly superseded by SIDECAR_SPECS
      if (
        rec.id.includes("cho-shishuu") ||
        rec.id.includes("jumpgold4") ||
        rec.id.includes("dbz_anime_special") ||
        rec.id.includes("jumpgold5") ||
        rec.id.includes("goku-densetsu") ||
        rec.id.includes("dragonbook_movies") ||
        rec.id.includes("animage") ||
        rec.id.includes("jump-ryu") ||
        rec.id.includes("vjump") ||
        rec.id.includes("saikyo")
      ) {
        continue;
      }
      const rowIdx = (rec.transcriptRow ?? idx + 1) - 1;
      const row = mainRows[rowIdx];
      const md = extractTextField(row?.text);
      if (!md || md.length < 40) continue;
      const routing = resolveTargetForMainRow(rec);
      const pageLabel = rec.page
        ? `p.${rec.page}`
        : rec.pageRange
          ? `pp.${rec.pageRange}`
          : `r${rowIdx + 1}`;
      units.push({
        unitId: `print:${rec.id}`,
        sourceFile: "print-transcripts.jsonl",
        documentTitle: rec.title,
        year: routing.year,
        pageLabel,
        pageNumber: typeof rec.page === "number" ? rec.page : null,
        participants: rec.participants ?? [],
        markdown: md,
        targetBookId: routing.targetBookId,
        coverFallbackBookId: routing.coverFallbackBookId,
        dossierKey: routing.dossierKey,
        dossierTitle: routing.dossierTitle,
        dossierAuthor: routing.dossierAuthor,
        dossierYear: routing.year,
        completenessOk: true,
      });
    }
  }

  return units;
}

async function httpsRequestIpv4(
  url: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: string | Uint8Array;
    timeoutMs?: number;
  },
): Promise<{ status: number; bodyText: string }> {
  return new Promise((resolvePromise, rejectPromise) => {
    const req = httpsRequest(
      url,
      {
        method: options.method ?? "GET",
        headers: options.headers,
        family: 4,
        timeout: options.timeoutMs ?? 20_000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          resolvePromise({
            status: res.statusCode ?? 0,
            bodyText: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("Request timeout")));
    req.on("error", rejectPromise);
    if (options.body) req.write(options.body);
    req.end();
  });
}

async function resolveAndMirrorCover(
  sourceId: string,
  sourceUrl: string,
  cfAccountId: string | undefined,
  cfToken: string | undefined,
  cdnBase: string,
  apply: boolean,
): Promise<string | null> {
  if (!sourceUrl) return null;
  let ogUrl = "";
  try {
    const res = await fetch(sourceUrl, { signal: AbortSignal.timeout(10_000) });
    if (res.ok) {
      const html = await res.text();
      ogUrl =
        html.match(/property=["']og:image["']\s+content=["']([^"']+)["']/i)?.[1] ??
        html.match(/content=["']([^"']+)["']\s+property=["']og:image["']/i)?.[1] ??
        "";
    }
  } catch {
    return null;
  }
  if (!ogUrl) return null;

  const numId = sourceId.replace(/^interview_db_official_/, "");
  const rawExt = ogUrl.split(".").pop()?.toLowerCase() ?? "jpg";
  const ext = rawExt === "png" || rawExt === "webp" || rawExt === "jpeg" ? rawExt : "jpg";
  const r2Key = `assets/wiki/databooks/official-interview-${numId}.${ext}`;
  const relativeCover = `./${r2Key}`;

  try {
    const head = await fetch(`${cdnBase.replace(/\/+$/, "")}/${r2Key}`, {
      method: "HEAD",
      signal: AbortSignal.timeout(5_000),
    });
    if (head.ok) return relativeCover;
  } catch {
    // Upload below when applying.
  }

  if (!apply) return relativeCover;
  if (!cfAccountId || !cfToken) return ogUrl;

  try {
    const imgRes = await fetch(ogUrl, { signal: AbortSignal.timeout(12_000) });
    if (!imgRes.ok) return ogUrl;
    const buf = new Uint8Array(await imgRes.arrayBuffer());
    const contentType = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    const put = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/r2/buckets/${R2_BUCKET}/objects/${r2Key}`,
      {
        method: "PUT",
        headers: {
          authorization: `Bearer ${cfToken}`,
          "content-type": contentType,
          "cache-control": "public, max-age=31536000, immutable",
        },
        body: buf,
        signal: AbortSignal.timeout(20_000),
      },
    );
    return put.ok ? relativeCover : ogUrl;
  } catch {
    return ogUrl;
  }
}

async function depositPagesApi(
  siteUrl: string,
  token: string,
  bookId: number,
  pages: DatabookPageInput[],
  mode: "merge" | "replace",
): Promise<{ ok: boolean; status: number; body: string }> {
  const endpoint = `${siteUrl.replace(/\/+$/, "")}/api/databooks/${bookId}/transcription`;
  const payload = JSON.stringify({ mode, pages });
  const headers = {
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
  };
  let last = { ok: false, status: 0, body: "not attempted" };
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: payload,
        signal: AbortSignal.timeout(30_000),
      });
      last = { ok: res.ok, status: res.status, body: await res.text() };
      if (last.ok || (last.status >= 400 && last.status < 500 && last.status !== 429)) return last;
    } catch (err) {
      // Fallback to explicit IPv4 socket when native fetch hits local IPv6 EACCES on Cloudflare.
      try {
        const ipv4 = await httpsRequestIpv4(endpoint, {
          method: "POST",
          headers: { ...headers, "content-length": String(Buffer.byteLength(payload)) },
          body: payload,
          timeoutMs: 30_000,
        });
        last = {
          ok: ipv4.status >= 200 && ipv4.status < 300,
          status: ipv4.status,
          body: ipv4.bodyText,
        };
        if (last.ok || (last.status >= 400 && last.status < 500 && last.status !== 429))
          return last;
      } catch (ipv4Err) {
        last = {
          ok: false,
          status: 0,
          body: ipv4Err instanceof Error ? ipv4Err.message : String(err),
        };
      }
    }
    if (attempt < 3) await Bun.sleep(attempt * 1000);
  }
  return last;
}

function runSelfTest(): void {
  const sampleMd = `# [テストインタビュー]｜ 【公式】ドラゴンボールオフィシャルサイト
- Date : 2024-03-21
- Source : https://dragon-ball-official.com/news/01_2507.html
- Participants : とよたろう、鳥山明

## Texte japonais extrait

ーーテストの質問はここに長めに書かれていますか？

はい、とても長いテストの回答がここに入ります。`;
  const parsed = parseOfficialMarkdown("interview_db_official_2507", sampleMd);
  if (parsed.title !== "テストインタビュー") throw new Error(`bad title: ${parsed.title}`);
  if (parsed.publicationDate !== "2024-03-21") throw new Error("bad date");
  if (parsed.participants.length !== 2) throw new Error("bad participants");
  if (!parsed.bodyMarkdown.includes("とても長いテスト")) throw new Error("bad body");

  const extracted = extractTextField({
    kind: "text",
    markdown: "# Heading\n\nこれは非常に長いインタビュー本文のテスト行です。",
  });
  if (!extracted.includes("インタビュー本文")) throw new Error("extractTextField failed");

  const probes = extractSubstantiveProbes(parsed.bodyMarkdown);
  if (probes.length === 0) throw new Error("extractSubstantiveProbes empty");

  const doubleEncoded = JSON.stringify([{ number: 1, text: "テスト" }]);
  if (parseDbPages(doubleEncoded).length !== 1)
    throw new Error("parseDbPages double-encoded failed");

  if (!existsSync(DEFAULT_CORPUS_DIR)) {
    throw new Error(`corpus directory missing: ${DEFAULT_CORPUS_DIR}`);
  }
  const units = loadPrintUnits(DEFAULT_CORPUS_DIR);
  if (units.length < 40) throw new Error(`expected >= 40 print units, got ${units.length}`);
  if (units.some((u) => u.unitId.includes("cho-gashuu"))) {
    throw new Error("title-only cho-gashuu stub must be excluded");
  }
  console.log(`ingest-interviews self-test OK (printUnits=${units.length})`);
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      "self-test": { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
      apply: { type: "boolean", default: false },
      "corpus-dir": { type: "string", default: DEFAULT_CORPUS_DIR },
      "site-url": { type: "string", default: process.env.SHENRON_SITE_URL || DEFAULT_SITE_URL },
      "cdn-url": { type: "string", default: process.env.NEXT_PUBLIC_CDN_URL || DEFAULT_CDN_BASE },
    },
  });

  if (values["self-test"]) {
    runSelfTest();
    return;
  }

  const apply = Boolean(values.apply) && !values["dry-run"];
  const dbUrl = process.env.DATABASE_URL?.trim();
  const apiToken = (
    process.env.DATABOOKS_API_TOKEN ||
    process.env.SHENRON_ADMIN_TOKEN ||
    ""
  ).trim();
  if (!dbUrl) {
    throw new Error("DATABASE_URL is required in environment.");
  }
  if (apply && !apiToken) {
    throw new Error("SHENRON_ADMIN_TOKEN or DATABOOKS_API_TOKEN is required for --apply.");
  }

  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const siteUrl = values["site-url"]!.replace(/\/+$/, "");
  const cdnBase = values["cdn-url"]!.replace(/\/+$/, "");
  const corpusDir = resolve(values["corpus-dir"]!);

  const db = new SQL(dbUrl);
  try {
    const existingBooks = (await db`
      SELECT id, kind, visible, title, source_url, cover, description, pages
      FROM bot.db_databooks
      ORDER BY id
    `) as Array<{
      id: number;
      kind: string;
      visible: boolean;
      title: string;
      source_url: string | null;
      cover: string | null;
      description: string | null;
      pages: unknown;
    }>;

    const bookCoverById = new Map<number, string>();
    const bookBySourceUrl = new Map<string, number>();
    const bookByTitleNorm = new Map<string, number>();
    const bookHaystacks: Array<{ id: number; hay: string }> = [];

    for (const b of existingBooks) {
      const idNum = Number(b.id);
      if (b.cover) bookCoverById.set(idNum, b.cover);
      if (b.source_url) bookBySourceUrl.set(b.source_url.trim(), idNum);
      bookByTitleNorm.set(normalizeForProbe(b.title), idNum);
      const pgs = parseDbPages(b.pages);
      bookHaystacks.push({
        id: idNum,
        hay: normalizeForProbe(
          [b.title, b.description ?? "", ...pgs.map((p) => String(p.text ?? ""))].join(" "),
        ),
      });
    }

    const existingCanon = (await db`
      SELECT c.id, c.hash, c.visible, left(c.text, 500) AS txt,
        coalesce((
          SELECT (w.after->>'visible')::boolean = false
          FROM public.wiki_revisions w
          WHERE w."tableName" = 'canon_references' AND w."rowId" = c.id AND w.after ? 'visible'
          ORDER BY w."createdAt" DESC
          LIMIT 1
        ), false) AS retrait
      FROM public.canon_references c
    `) as Array<{ id: string; hash: string; visible: boolean; txt: string; retrait: boolean }>;

    const canonById = new Map(existingCanon.map((r) => [r.id, r]));
    const canonNormTexts = existingCanon
      .filter((r) => r.visible)
      .map((r) => normalizeForProbe(r.txt));

    // ── Plan 1: 14 official web interviews ───────────────────────────────────
    const mdDir = join(corpusDir, "transcripts");
    const mdFiles = readdirSync(mdDir)
      .filter((f) => f.endsWith(".md"))
      .toSorted();
    const officialPlanned: Array<{
      parsed: ParsedMdInterview;
      existingBookId: number | null;
      cover: string | null;
    }> = [];

    for (const f of mdFiles) {
      const sourceId = f.replace(/\.md$/, "");
      const parsed = parseOfficialMarkdown(sourceId, readFileSync(join(mdDir, f), "utf8"));
      const existingBookId =
        (parsed.sourceUrl ? bookBySourceUrl.get(parsed.sourceUrl) : undefined) ??
        bookByTitleNorm.get(normalizeForProbe(parsed.title)) ??
        null;
      const existingCover = existingBookId ? (bookCoverById.get(existingBookId) ?? null) : null;
      const cover =
        existingCover ??
        (await resolveAndMirrorCover(
          sourceId,
          parsed.sourceUrl,
          cfAccountId,
          cfToken,
          cdnBase,
          apply,
        ));
      officialPlanned.push({ parsed, existingBookId, cover });
    }

    // ── Plan 2: Placeholder enrichments (#34 JGS 5, #35 JGS 4) & Dossiers ───
    const printUnits = loadPrintUnits(corpusDir);
    const placeholderUpdates = new Map<number, DatabookPageInput[]>();
    const dossierTitleByKey = new Map<string, string>();
    const dossierGroups = new Map<
      string,
      {
        title: string;
        author: string;
        year: number | null;
        coverBookId: number;
        units: PrintTranscriptUnit[];
      }
    >();

    for (const u of printUnits) {
      if (u.targetBookId === 34 || u.targetBookId === 35) {
        if (u.pageNumber) {
          const list = placeholderUpdates.get(u.targetBookId) ?? [];
          // Deduplicate same pageNumber (prefer earlier p101-review over 101-102)
          if (!list.some((item) => item.number === u.pageNumber)) {
            list.push({ number: u.pageNumber, text: u.markdown });
            placeholderUpdates.set(u.targetBookId, list);
          }
        }
        continue;
      }

      if (u.dossierKey && u.dossierTitle && u.coverFallbackBookId) {
        dossierTitleByKey.set(u.dossierKey, u.dossierTitle);
        // Verify not already present verbatim in DB books
        const probes = extractSubstantiveProbes(u.markdown);
        const alreadyInDb = probes.some((pr) => bookHaystacks.some((bh) => bh.hay.includes(pr)));
        if (!alreadyInDb) {
          const cur = dossierGroups.get(u.dossierKey) ?? {
            title: u.dossierTitle,
            author: u.dossierAuthor ?? u.participants.join(", "),
            year: u.dossierYear,
            coverBookId: u.coverFallbackBookId,
            units: [],
          };
          cur.units.push(u);
          dossierGroups.set(u.dossierKey, cur);
        }
      }
    }

    // Also fix Daima #488 missing cover if #488 p.1 already has scan image
    const book488 = existingBooks.find((b) => Number(b.id) === 488);
    const book488P1Img = book488
      ? (parseDbPages(book488.pages).find((p) => Number(p.number) === 1)?.image ?? null)
      : null;
    const fixBook488Cover = book488 && !book488.cover && book488P1Img ? book488P1Img : null;

    // ── Report plan ──────────────────────────────────────────────────────────
    const newOfficialBooks = officialPlanned.filter((o) => !o.existingBookId);
    const missingDossiers = [...dossierGroups.entries()].filter(
      ([, g]) => !bookByTitleNorm.has(normalizeForProbe(g.title)),
    );

    console.log(
      `[ingest-interviews] mode=${apply ? "APPLY" : "DRY-RUN"} officialMd=${officialPlanned.length} (newBooks=${newOfficialBooks.length}) placeholderBooks=${placeholderUpdates.size} dossiersNew=${missingDossiers.length} fix488Cover=${Boolean(fixBook488Cover)} printUnitsTotal=${printUnits.length}`,
    );
    for (const o of newOfficialBooks) {
      console.log(
        `  + official book: ${o.parsed.sourceId} | "${o.parsed.title}" | cover=${o.cover ?? "NONE"}`,
      );
    }
    for (const [bookId, pgs] of placeholderUpdates) {
      console.log(
        `  ~ enrich placeholder #${bookId}: ${pgs.length} pages (${pgs.map((p) => p.number).join(",")})`,
      );
    }
    for (const [k, g] of missingDossiers) {
      console.log(
        `  + dossier [${k}]: "${g.title}" (${g.units.length} pages, cover from #${g.coverBookId})`,
      );
    }

    const officialBookIds = new Map<string, number>();
    for (const o of officialPlanned) {
      if (o.existingBookId) officialBookIds.set(o.parsed.sourceId, o.existingBookId);
    }
    const dossierBookIds = new Map<string, number>();
    for (const [k, title] of dossierTitleByKey) {
      const existingId = bookByTitleNorm.get(normalizeForProbe(title));
      if (existingId) dossierBookIds.set(k, existingId);
    }

    if (apply) {
      // Backfill cover & pages image if an existing interview book (#513 etc.) missed its cover
      for (const o of officialPlanned) {
        if (o.existingBookId && o.cover && !bookCoverById.get(o.existingBookId)) {
          const pagesPayload: DatabookPageInput[] = [
            { number: 1, text: o.parsed.bodyMarkdown, image: o.cover },
          ];
          await db`UPDATE bot.db_databooks SET cover = ${o.cover} WHERE id = ${o.existingBookId} AND (cover IS NULL OR cover = '')`;
          const txRes = await depositPagesApi(
            siteUrl,
            apiToken,
            o.existingBookId,
            pagesPayload,
            "replace",
          );
          if (!txRes.ok) {
            console.warn(`  WARN /transcription backfill #${o.existingBookId}: ${txRes.status}`);
          }
          console.log(`  FIXED cover #${o.existingBookId} (${o.parsed.sourceId}) -> ${o.cover}`);
        }
      }

      // 1) Insert official web interviews atomically into PG + reindex via /transcription
      for (const o of newOfficialBooks) {
        if (!o.cover) {
          throw new Error(`Refusing hollow entity without cover for ${o.parsed.sourceId}`);
        }
        const desc = `Entretien officiel Dragon Ball (${o.parsed.publicationDate ?? "date non précisée"}) avec ${o.parsed.participants.join(", ") || "l'équipe officielle"}. Archive japonaise intégrale issue du site officiel.`;
        const pagesPayload: DatabookPageInput[] = [
          { number: 1, text: o.parsed.bodyMarkdown, image: o.cover },
        ];
        const [inserted] = (await db`
          INSERT INTO bot.db_databooks
            (kind, category, title, author, published_at, cover, description, source_url, visible, pages)
          VALUES
            (${"interview"}, ${"Interview"}, ${o.parsed.title}, ${o.parsed.participants.join(", ") || null},
             ${o.parsed.publishedAtUnix}, ${o.cover}, ${desc}, ${o.parsed.sourceUrl || null}, ${true},
             ${db.json(pagesPayload)})
          RETURNING id
        `) as Array<{ id: number }>;
        const txRes = await depositPagesApi(
          siteUrl,
          apiToken,
          inserted.id,
          pagesPayload,
          "replace",
        );
        if (!txRes.ok) {
          console.warn(`  WARN /transcription reindex #${inserted.id}: ${txRes.status}`);
        }
        officialBookIds.set(o.parsed.sourceId, inserted.id);
        console.log(`  CREATED #${inserted.id} (${o.parsed.sourceId}) cover=${o.cover}`);
      }

      // 2) Enrich #34 and #35 placeholder pages cleanly via /transcription
      for (const [bookId, pgs] of placeholderUpdates) {
        const res = await depositPagesApi(siteUrl, apiToken, bookId, pgs, "merge");
        if (!res.ok)
          throw new Error(
            `POST /api/databooks/${bookId}/transcription failed: ${res.status} ${res.body}`,
          );
        console.log(`  ENRICHED #${bookId} (${pgs.length} pages): ${res.status}`);
      }

      // 3) Create missing print interview dossiers inheriting parent verified R2 cover
      for (const [k, g] of missingDossiers) {
        const parentCover = bookCoverById.get(g.coverBookId);
        if (!parentCover) {
          throw new Error(`Parent #${g.coverBookId} has no verified cover for dossier ${k}`);
        }
        const pagesPayload: DatabookPageInput[] = g.units.map((u, idx) => ({
          number: idx + 1,
          text: `# ${u.documentTitle} (${u.pageLabel})\n\n${u.markdown}`,
          image: parentCover,
        }));
        const desc = `Dossier d'entretiens vérifiés en japonais (${g.units.map((u) => u.pageLabel).join(", ")}), transcrits visuellement depuis les planches originales.`;
        const pubAt = g.year ? Math.floor(Date.parse(`${g.year}-01-01T00:00:00Z`) / 1000) : null;
        const [inserted] = (await db`
          INSERT INTO bot.db_databooks
            (kind, category, title, author, published_at, cover, description, visible, pages)
          VALUES
            (${"interview"}, ${"Interview"}, ${g.title}, ${g.author}, ${pubAt}, ${parentCover}, ${desc}, ${true},
             ${db.json(pagesPayload)})
          RETURNING id
        `) as Array<{ id: number }>;
        const txRes = await depositPagesApi(
          siteUrl,
          apiToken,
          inserted.id,
          pagesPayload,
          "replace",
        );
        if (!txRes.ok) {
          console.warn(`  WARN /transcription reindex dossier #${inserted.id}: ${txRes.status}`);
        }
        dossierBookIds.set(k, inserted.id);
        console.log(`  CREATED dossier #${inserted.id} (${k}, ${pagesPayload.length} pages)`);
      }

      if (fixBook488Cover) {
        await db`UPDATE bot.db_databooks SET cover = ${fixBook488Cover} WHERE id = 488 AND (cover IS NULL OR cover = '')`;
        console.log(`  FIXED #488 cover -> ${fixBook488Cover}`);
      }
    }

    // ── Plan 3: Upsert verified interviews into public.canon_references ──────
    interface CanonUpsert {
      id: string;
      subject: string;
      keywords: string[];
      text: string;
      source: string;
      year: number | null;
      document: string;
      lang: "ja";
      href: string | null;
      hash: string;
    }

    const canonPayloads: CanonUpsert[] = [];

    for (const o of officialPlanned) {
      const bookId = officialBookIds.get(o.parsed.sourceId);
      const href = bookId ? `/wiki/databooks/${bookId}#planche-1` : o.parsed.sourceUrl || null;
      const year = o.parsed.publicationDate ? Number(o.parsed.publicationDate.slice(0, 4)) : null;
      const id = `interview-official-${o.parsed.sourceId.replace(/^interview_db_official_/, "")}`;
      const subject = `Interview officielle (${o.parsed.publicationDate ?? "web"}) — ${o.parsed.title}`;
      const text = o.parsed.bodyMarkdown.slice(0, 4000);
      const keywords = extractCanonicalKeywords(
        [o.parsed.title, ...o.parsed.participants],
        ["dragon ball official"],
      );
      const row = {
        subject,
        keywords,
        text,
        source: `${o.parsed.title} (${o.parsed.sourceUrl})`,
        year: Number.isFinite(year) ? year : null,
        document: o.parsed.title,
        lang: "ja" as const,
        href,
      };
      canonPayloads.push({ id, ...row, hash: computeCanonHash(row) });
    }

    for (const u of printUnits) {
      const dossierId = u.dossierKey ? dossierBookIds.get(u.dossierKey) : undefined;
      const bookId = dossierId ?? u.targetBookId;
      const href = bookId
        ? dossierId
          ? `/wiki/databooks/${dossierId}`
          : u.pageNumber &&
              (u.targetBookId === 34 ||
                u.targetBookId === 35 ||
                u.targetBookId === 19 ||
                u.targetBookId === 488)
            ? `/wiki/databooks/${bookId}#planche-${u.pageNumber}`
            : `/wiki/databooks/${bookId}`
        : null;
      const id = `interview-${u.unitId.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 72)}`;
      const probes = extractSubstantiveProbes(u.markdown);
      // Skip only if a DIFFERENT visible canon row already indexes the exact same passage
      const existingSameId = canonById.get(id);
      const dupInOtherCanon =
        !existingSameId && probes.some((pr) => canonNormTexts.some((ct) => ct.includes(pr)));
      if (dupInOtherCanon) continue;

      const subject = `${u.documentTitle} (${u.pageLabel})`;
      const text = u.markdown.slice(0, 4000);
      const keywords = extractCanonicalKeywords([u.documentTitle, ...u.participants], []);
      const row = {
        subject,
        keywords,
        text,
        source: `${u.documentTitle}, ${u.pageLabel} (transcription visuelle)`,
        year: u.year,
        document: u.documentTitle,
        lang: "ja" as const,
        href,
      };
      canonPayloads.push({ id, ...row, hash: computeCanonHash(row) });
    }

    let canonInsert = 0;
    let canonUpdate = 0;
    let canonUnchanged = 0;
    let canonSkippedRetrait = 0;

    for (const r of canonPayloads) {
      const ex = canonById.get(r.id);
      if (ex?.retrait) {
        canonSkippedRetrait++;
        continue;
      }
      if (ex && ex.hash === r.hash && ex.visible) {
        canonUnchanged++;
        continue;
      }
      if (ex) canonUpdate++;
      else canonInsert++;

      if (apply) {
        await db`
          INSERT INTO public.canon_references
            (id, subject, keywords, text, text_fr, source, year, document, lang, provenance, href, hash, visible, seen_at, updated_at)
          VALUES
            (${r.id}, ${r.subject}, ${db.json(r.keywords)}, ${r.text}, ${null}, ${r.source}, ${r.year}, ${r.document}, ${r.lang}, ${"manuel"}, ${r.href}, ${r.hash}, ${true}, now(), now())
          ON CONFLICT (id) DO UPDATE SET
            subject = excluded.subject,
            keywords = excluded.keywords,
            text = excluded.text,
            source = excluded.source,
            year = excluded.year,
            document = excluded.document,
            lang = excluded.lang,
            href = excluded.href,
            hash = excluded.hash,
            seen_at = now(),
            updated_at = now()
        `;
      }
    }

    console.log(
      `[ingest-interviews] canon_references plan: total=${canonPayloads.length} insert=${canonInsert} update=${canonUpdate} unchanged=${canonUnchanged} skippedRetrait=${canonSkippedRetrait}`,
    );
  } finally {
    await db.close();
  }
}

await main();
