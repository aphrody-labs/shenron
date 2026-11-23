// SPDX-License-Identifier: Apache-2.0
/**
 * Canonical ASCII slugs and series registry shared across the Backend API,
 * Watch Theater (`tv.dragonballfr.com`), and Encyclopedia (`wiki.dragonballfr.com`).
 */

export interface SeriesMeta {
  code: string;
  slug: string;
  label: string;
  shortLabel: string;
  titleNative: string;
  titleRomaji: string;
  status: "En cours" | "Terminé";
  studio: string;
  langs: ("vostfr" | "vf" | "vo")[];
  era: string;
  years: string;
  description: string;
  accentHex: string;
  trailerUrl?: string | null;
}

export const SERIES_REGISTRY: readonly SeriesMeta[] = [
  {
    code: "DBS_BEERUS",
    slug: "dragon-ball-super-beerus",
    label: "Dragon Ball Super: Beerus",
    shortLabel: "DBS: Beerus",
    titleNative: "ドラゴンボール超 ビルス",
    titleRomaji: "Doragon Bōru Sūpā: Birusu",
    status: "En cours",
    studio: "Toei Animation",
    langs: ["vostfr", "vo"],
    era: "Âge 778",
    years: "2026",
    description:
      "Le réveil du Dieu de la Destruction de l’Univers 7 et la naissance du Super Saiyan Divin.",
    accentHex: "#c84bff",
    trailerUrl: "https://dragonball-super.com/",
  },
  {
    code: "DB_DAIMA",
    slug: "dragon-ball-daima",
    label: "Dragon Ball DAIMA",
    shortLabel: "DAIMA",
    titleNative: "ドラゴンボールDAIMA",
    titleRomaji: "Doragon Bōru Daima",
    status: "Terminé",
    studio: "Toei Animation",
    langs: ["vostfr", "vf", "vo"],
    era: "Âge 775",
    years: "2024–2025",
    description:
      "Rajeunis par un vœu dans le Royaume des Démons, Son Goku et ses alliés explorent trois mondes inédits.",
    accentHex: "#ff7a1a",
    trailerUrl: "https://dragonballdaima.com/",
  },
  {
    code: "DB",
    slug: "dragon-ball",
    label: "Dragon Ball",
    shortLabel: "Dragon Ball",
    titleNative: "ドラゴンボール",
    titleRomaji: "Doragon Bōru",
    status: "Terminé",
    studio: "Toei Animation",
    langs: ["vostfr", "vf"],
    era: "Âge 749–756",
    years: "1986–1989",
    description:
      "Des montagnes du Mont Paozu aux tournois Tenkaichi Budokai, l’enfance et les premières quêtes de Son Goku.",
    accentHex: "#edc760",
  },
  {
    code: "DBZ",
    slug: "dragon-ball-z",
    label: "Dragon Ball Z",
    shortLabel: "DBZ",
    titleNative: "ドラゴンボールZ",
    titleRomaji: "Doragon Bōru Zetto",
    status: "Terminé",
    studio: "Toei Animation",
    langs: ["vostfr", "vf"],
    era: "Âge 761–784",
    years: "1989–1996",
    description:
      "Saiyans, Namek, Freezer, Cell et Majin Boo : l’épopée légendaire qui a défini l’anime shōnen.",
    accentHex: "#ff7a1a",
  },
  {
    code: "DBZ_KAI",
    slug: "dragon-ball-z-kai",
    label: "Dragon Ball Z Kai",
    shortLabel: "DBZ Kai",
    titleNative: "ドラゴンボール改",
    titleRomaji: "Doragon Bōru Kai",
    status: "Terminé",
    studio: "Toei Animation",
    langs: ["vostfr", "vf"],
    era: "Âge 761–767",
    years: "2009–2011",
    description:
      "Montage remastérisé et fidèle au manga original de l’arrivée de Raditz jusqu’au Cell Game.",
    accentHex: "#f59e0b",
  },
  {
    code: "DBZ_KAI_FINAL",
    slug: "dragon-ball-z-kai-final-chapters",
    label: "Dragon Ball Z Kai: The Final Chapters",
    shortLabel: "Kai Final",
    titleNative: "ドラゴンボール改 魔人ブウ編",
    titleRomaji: "Doragon Bōru Kai: Majin Bū-hen",
    status: "Terminé",
    studio: "Toei Animation",
    langs: ["vostfr", "vf"],
    era: "Âge 774–784",
    years: "2014–2015",
    description:
      "L’arc Majin Boo remastérisé en haute définition jusqu’au 28e Tenkaichi Budokai.",
    accentHex: "#f59e0b",
  },
  {
    code: "DBGT",
    slug: "dragon-ball-gt",
    label: "Dragon Ball GT",
    shortLabel: "DBGT",
    titleNative: "ドラゴンボールGT",
    titleRomaji: "Doragon Bōru Jī Tī",
    status: "Terminé",
    studio: "Toei Animation",
    langs: ["vostfr", "vf"],
    era: "Âge 789–889",
    years: "1996–1997",
    description:
      "Voyage galactique, Baby, Super C-17 et les Dragons Maléfiques jusqu’au Super Saiyan 4.",
    accentHex: "#ef4444",
  },
  {
    code: "DBS",
    slug: "dragon-ball-super",
    label: "Dragon Ball Super",
    shortLabel: "DBS",
    titleNative: "ドラゴンボール超",
    titleRomaji: "Doragon Bōru Sūpā",
    status: "Terminé",
    studio: "Toei Animation",
    langs: ["vostfr", "vf"],
    era: "Âge 778–780",
    years: "2015–2018",
    description:
      "Les douze univers, Goku Black, l’Ultra Instinct et le Tournoi du Pouvoir.",
    accentHex: "#38c6ff",
  },
  {
    code: "SDBH",
    slug: "super-dragon-ball-heroes",
    label: "Super Dragon Ball Heroes",
    shortLabel: "SDBH",
    titleNative: "スーパードラゴンボールヒーローズ",
    titleRomaji: "Sūpā Doragon Bōru Hīrōzu",
    status: "Terminé",
    studio: "Toei Animation",
    langs: ["vostfr"],
    era: "Hors-série",
    years: "2018–2024",
    description:
      "Anime promotionnel autour de la Planète Prison, des Guerriers de la Zone Noyau et du Big Bang Mission.",
    accentHex: "#7db3f0",
  },
];

const BY_CODE = new Map<string, SeriesMeta>(SERIES_REGISTRY.map((s) => [s.code, s]));
const BY_SLUG = new Map<string, SeriesMeta>(SERIES_REGISTRY.map((s) => [s.slug, s]));

export const SERIES_LABELS: Readonly<Record<string, { label: string; era: string }>> =
  Object.fromEntries(SERIES_REGISTRY.map((s) => [s.code, { label: s.label, era: s.era }]));

/** Normalize any Unicode text into a deterministic lowercase ASCII URL slug. */
export function slugifyAscii(input: string, maxLen = 72): string {
  return input
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLen)
    .replace(/-+$/, "");
}

/** Resolve a canonical series metadata entry from either a series code (`DBS_BEERUS`) or slug (`dragon-ball-super-beerus`). */
export function resolveSeriesMeta(codeOrSlug: string | null | undefined): SeriesMeta | null {
  if (!codeOrSlug) return null;
  const trimmed = codeOrSlug.trim();
  if (!trimmed) return null;
  const upper = trimmed.toUpperCase().replace(/-/g, "_");
  const byCode = BY_CODE.get(upper) ?? BY_CODE.get(trimmed.toUpperCase());
  if (byCode) return byCode;
  const lower = trimmed.toLowerCase();
  return BY_SLUG.get(lower) ?? null;
}

/** Convert a series code (`DBS_BEERUS`) to its clean URL slug (`dragon-ball-super-beerus`). */
export function seriesSlugFromCode(code: string): string {
  const meta = resolveSeriesMeta(code);
  return meta ? meta.slug : slugifyAscii(code) || "series";
}

/** Convert either a series slug or series code into the canonical DB code (`DBS_BEERUS`). */
export function seriesCodeFromInput(input: string | null | undefined): string | undefined {
  if (!input) return undefined;
  const meta = resolveSeriesMeta(input);
  if (meta) return meta.code;
  const trimmed = input.trim();
  return trimmed ? trimmed.toUpperCase() : undefined;
}

/** Build a deterministic canonical episode slug (preferring clean DB slug; falling back to `<id>-<slug>`). */
export function canonicalEpisodeSlug(ep: {
  id: number;
  slug?: string | null;
  title?: string | null;
  series?: string;
  numberInSeries?: number | null;
}): string {
  const raw = ep.slug?.trim();
  if (raw && !/^\d+$/.test(raw)) {
    return raw;
  }
  const prefix = ep.series ? seriesSlugFromCode(ep.series) : "episode";
  const num =
    ep.numberInSeries !== null && ep.numberInSeries !== undefined
      ? String(ep.numberInSeries).padStart(3, "0")
      : String(ep.id);
  const titleSlug = ep.title ? slugifyAscii(ep.title, 56) : "";
  return titleSlug ? `${prefix}-${num}-${titleSlug}` : `${prefix}-${num}`;
}

/** Build a deterministic canonical slug for a character. */
export function canonicalCharacterSlug(char: {
  id: number;
  slug?: string | null;
  name: string;
}): string {
  const raw = char.slug?.trim();
  if (raw && !/^\d+$/.test(raw)) return raw;
  const base = slugifyAscii(char.name, 64);
  return base || `personnage-${char.id}`;
}
