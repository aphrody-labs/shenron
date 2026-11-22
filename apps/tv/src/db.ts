// SPDX-License-Identifier: Apache-2.0
import { SQL } from "bun";

export const SERIES_LABELS: Record<string, string> = {
  DBS_BEERUS: "Dragon Ball Super: Beerus",
  DB_DAIMA: "Dragon Ball Daima",
  DBS: "Dragon Ball Super",
  DBZ: "Dragon Ball Z",
  DB: "Dragon Ball",
  DBGT: "Dragon Ball GT",
};

export const SERIES_ORDER = ["DBS_BEERUS", "DB_DAIMA", "DBS", "DBZ", "DB", "DBGT"] as const;

export interface EpisodeRow {
  id: number;
  series: string;
  number_in_series: number | null;
  title: string;
  title_ja: string | null;
  title_romaji: string | null;
  air_date: number | null;
  duration_sec: number | null;
  synopsis: string | null;
  synopsis_fr: string | null;
  image: string | null;
  video_url: string | null;
  stream_url: string | null;
  subtitles: { src: string; lang: string; label: string }[] | null;
  players: { name: string; provider: string; embedUrl: string; lang?: string }[] | null;
  availability: { url: string; label: string; provider: string; available: boolean; langs?: string[] }[] | null;
  official_metadata: { stills?: string[]; synopsisJa?: string } | null;
}

export interface MovieRow {
  id: number;
  title: string;
  title_ja: string | null;
  release_year: number | null;
  duration_min: number | null;
  image: string | null;
  synopsis: string | null;
}

export interface SeriesSummary {
  series: string;
  label: string;
  count: number;
  firstId: number;
}

let sqlClient: SQL | null = null;

function db(): SQL | null {
  if (sqlClient) return sqlClient;
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  sqlClient = new SQL(url);
  return sqlClient;
}

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return "https://dragonballfr.com/banners/dbs-beerus-2026.jpg";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (url.startsWith("/")) return `https://dragonballfr.com${url}`;
  return `https://cdn.dragonballfr.com/${url}`;
}

export function formatDuration(sec: number | null | undefined): string {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return "23:17";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatAirDate(epoch: number | null | undefined): string {
  if (!epoch) return "";
  return new Date(epoch * 1000).toLocaleDateString("fr-FR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export async function listSeries(): Promise<SeriesSummary[]> {
  const client = db();
  if (!client) {
    return [
      { series: "DBS_BEERUS", label: SERIES_LABELS.DBS_BEERUS!, count: 7, firstId: 875 },
      { series: "DB_DAIMA", label: SERIES_LABELS.DB_DAIMA!, count: 20, firstId: 855 },
      { series: "DBS", label: SERIES_LABELS.DBS!, count: 131, firstId: 509 },
      { series: "DBZ", label: SERIES_LABELS.DBZ!, count: 291, firstId: 154 },
      { series: "DB", label: SERIES_LABELS.DB!, count: 153, firstId: 1 },
      { series: "DBGT", label: SERIES_LABELS.DBGT!, count: 64, firstId: 445 },
    ];
  }
  const rows = await client<{ series: string; count: string; first_id: number }[]>`
    SELECT series, COUNT(*)::text AS count, MIN(id)::int AS first_id
    FROM bot.db_episodes
    WHERE visible = true
    GROUP BY series
  `;
  const bySeries = new Map(rows.map((r) => [r.series, r]));
  return SERIES_ORDER.filter((s) => bySeries.has(s)).map((s) => {
    const row = bySeries.get(s)!;
    return {
      series: s,
      label: SERIES_LABELS[s] ?? s,
      count: Number(row.count),
      firstId: row.first_id,
    };
  });
}

export async function listEpisodes(series = "DBS_BEERUS", limit = 60): Promise<EpisodeRow[]> {
  const client = db();
  if (!client) {
    const res = await fetch(`https://dragonballfr.com/api/episodes?series=${encodeURIComponent(series)}&limit=${limit}`);
    if (!res.ok) return [];
    const data = (await res.json()) as { episodes?: any[]; items?: any[] };
    const items = data.episodes ?? data.items ?? [];
    return items.map((e: any) => ({
      id: Number(e.id),
      series: e.series ?? series,
      number_in_series: e.numberInSeries ?? e.number_in_series ?? null,
      title: e.title ?? `Épisode ${e.id}`,
      title_ja: e.titleJa ?? e.title_ja ?? null,
      title_romaji: e.titleRomaji ?? e.title_romaji ?? null,
      air_date: e.airDate ?? e.air_date ?? null,
      duration_sec: e.durationSec ?? e.duration_sec ?? null,
      synopsis: e.synopsis ?? null,
      synopsis_fr: e.synopsisFr ?? e.synopsis_fr ?? e.synopsis ?? null,
      image: e.image ?? null,
      video_url: e.videoUrl ?? e.video_url ?? null,
      stream_url: e.streamUrl ?? e.stream_url ?? null,
      subtitles: e.subtitles ?? null,
      players: e.players ?? null,
      availability: e.availability ?? null,
      official_metadata: e.officialMetadata ?? e.official_metadata ?? null,
    }));
  }
  return await client<EpisodeRow[]>`
    SELECT id, series, number_in_series, title, title_ja, title_romaji, air_date, duration_sec,
           synopsis, synopsis_fr, image, video_url, stream_url, subtitles, players, availability, official_metadata
    FROM bot.db_episodes
    WHERE visible = true AND series = ${series}
    ORDER BY number_in_series ASC NULLS LAST, id ASC
    LIMIT ${limit}
  `;
}

export async function getEpisode(id: number): Promise<EpisodeRow | null> {
  const client = db();
  if (!client) {
    const res = await fetch(`https://dragonballfr.com/api/episodes/${id}`);
    if (!res.ok) return null;
    const e = (await res.json()) as any;
    return {
      id: Number(e.id),
      series: e.series ?? "DBS_BEERUS",
      number_in_series: e.numberInSeries ?? e.number_in_series ?? null,
      title: e.title ?? `Épisode ${id}`,
      title_ja: e.titleJa ?? e.title_ja ?? null,
      title_romaji: e.titleRomaji ?? e.title_romaji ?? null,
      air_date: e.airDate ?? e.air_date ?? null,
      duration_sec: e.durationSec ?? e.duration_sec ?? null,
      synopsis: e.synopsis ?? null,
      synopsis_fr: e.synopsisFr ?? e.synopsis_fr ?? e.synopsis ?? null,
      image: e.image ?? null,
      video_url: e.videoUrl ?? e.video_url ?? null,
      stream_url: e.streamUrl ?? e.stream_url ?? null,
      subtitles: e.subtitles ?? null,
      players: e.players ?? null,
      availability: e.availability ?? null,
      official_metadata: e.officialMetadata ?? e.official_metadata ?? null,
    };
  }
  const rows = await client<EpisodeRow[]>`
    SELECT id, series, number_in_series, title, title_ja, title_romaji, air_date, duration_sec,
           synopsis, synopsis_fr, image, video_url, stream_url, subtitles, players, availability, official_metadata
    FROM bot.db_episodes
    WHERE id = ${id} AND visible = true
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function listMovies(limit = 40): Promise<MovieRow[]> {
  const client = db();
  if (!client) return [];
  return await client<MovieRow[]>`
    SELECT id, title, title_ja, release_year, duration_min, image, synopsis
    FROM bot.db_movies
    ORDER BY release_year DESC NULLS LAST, id DESC
    LIMIT ${limit}
  `;
}
