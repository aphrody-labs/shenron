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

function normalizedSeries(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Unrecognized editorial labels stay readable without inventing a destination. */
export function episodeSeriesHref(series: string): string | null {
  const normalized = normalizedSeries(series);
  const entry = Object.entries(EPISODE_SERIES_LABELS).find(
    ([code, label]) =>
      normalizedSeries(code) === normalized || normalizedSeries(label) === normalized,
  );
  const code = entry?.[0] ?? (normalized === "dragon ball kai" ? "DBZ_KAI" : null);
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
