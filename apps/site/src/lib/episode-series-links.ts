// SPDX-License-Identifier: Apache-2.0

/** Public series names are shared by API metadata and catalogue navigation. */
export const EPISODE_SERIES_LABELS: Record<string, string> = {
  DB: "Dragon Ball",
  DBZ: "Dragon Ball Z",
  DBZ_KAI: "Dragon Ball Z Kai",
  DBZ_KAI_FINAL: "Dragon Ball Z Kai – Final Chapters",
  DBGT: "Dragon Ball GT",
  DBS: "Dragon Ball Super",
  DBS_BEERUS: "Dragon Ball Super: Beerus",
  DB_DAIMA: "Dragon Ball Daima",
  SDBH: "Super Dragon Ball Heroes",
};

export const EPISODE_SERIES_SLUGS: Record<string, string> = {
  DB: "dragon-ball",
  DBZ: "dragon-ball-z",
  DBZ_KAI: "dragon-ball-z-kai",
  DBZ_KAI_FINAL: "dragon-ball-z-kai-final-chapters",
  DBGT: "dragon-ball-gt",
  DBS: "dragon-ball-super",
  DBS_BEERUS: "dragon-ball-super-beerus",
  DB_DAIMA: "dragon-ball-daima",
  SDBH: "super-dragon-ball-heroes",
  DB_SD: "dragon-ball-sd",
};

function normalizedSeries(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Resolves a series code (`DBS_BEERUS`), kebab slug (`dragon-ball-super-beerus`), or title to its code. */
export function resolveEpisodeSeriesCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const upper = trimmed.toUpperCase().replace(/-/g, "_");
  if (upper in EPISODE_SERIES_LABELS || upper in EPISODE_SERIES_SLUGS) return upper;
  const lower = trimmed.toLowerCase();
  for (const [code, slug] of Object.entries(EPISODE_SERIES_SLUGS)) {
    if (slug === lower) return code;
  }
  const normalized = normalizedSeries(trimmed);
  if (normalized === "dragon ball kai" || lower === "dragon-ball-kai") return "DBZ_KAI";
  if (lower === "dbs-beerus" || lower === "beerus") return "DBS_BEERUS";
  if (lower === "daima") return "DB_DAIMA";
  for (const [code, label] of Object.entries(EPISODE_SERIES_LABELS)) {
    if (normalizedSeries(label) === normalized) return code;
  }
  return null;
}

/** Canonical URL slug for a series code (e.g., `DBS_BEERUS` -> `dragon-ball-super-beerus`). */
export function episodeSeriesSlug(code: string): string {
  const upper = code.trim().toUpperCase();
  return (
    EPISODE_SERIES_SLUGS[upper] ??
    code
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
  );
}

/** Unrecognized editorial labels stay readable without inventing a destination. */
export function episodeSeriesHref(series: string): string | null {
  const code = resolveEpisodeSeriesCode(series);
  return code ? `/wiki/episodes/series/${code}` : null;
}

/** Deterministic, accent-stripped URL slug for an episode: `<id>-<slug>`. */
export function episodeSlug(ep: { id: number; title?: string | null }): string {
  const base = (ep.title ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72)
    .replace(/-+$/, "");
  return base ? `${ep.id}-${base}` : String(ep.id);
}

/** Accepts canonical base-10 ID (`881`) or canonical `<id>-<slug>` (`881-la-resurrection-de-f`). */
export function parseEpisodeSlugOrId(raw: string): number | null {
  const match = /^(0|[1-9][0-9]*)(?:-[a-z0-9][a-z0-9-]*)?$/.exec(raw);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isSafeInteger(n) ? n : null;
}
