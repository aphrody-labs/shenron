// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { dbUniverse } from "@/lib/db-universe";
import { unstable_cache } from "next/cache";
import { videoLanguages } from "@/lib/video-languages";
import { EPISODE_SERIES_LABELS } from "@/lib/episode-api";

export const SERIES_LABELS = EPISODE_SERIES_LABELS;

export const SERIES_YEARS: Record<string, string> = {
  DB: "1986-1989",
  DBZ: "1989-1996",
  DBZ_KAI: "2009-2011",
  DBZ_KAI_FINAL: "2014-2015",
  DBGT: "1996-1997",
  DBS: "2015-2018",
  DBS_BEERUS: "2026",
  DB_DAIMA: "2024-2025",
};

const SERIES_ORDER = [
  "DB",
  "DBZ",
  "DBZ_KAI",
  "DBZ_KAI_FINAL",
  "DBGT",
  "DBS",
  "DB_DAIMA",
  "DBS_BEERUS",
];

export const RAIL_CAP = 14;

export const orderSeries = (rows: { series: string }[] | null): string[] =>
  (rows ?? [])
    .map((r) => r.series)
    .toSorted((a, b) => {
      const ia = SERIES_ORDER.indexOf(a);
      const ib = SERIES_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

export const yearOf = (sec: number | null) => (sec ? new Date(sec * 1000).getFullYear() : null);

export const hasLang = (
  players: { lang?: "vf" | "vostfr" | "vost" }[] | null,
  lang: "vf" | "vostfr" | "vost",
): boolean => videoLanguages(players).includes(lang);

export { stripSourceTags } from "@/lib/media";

export const getEpisodesCached = unstable_cache(
  async (series: string, limit: number, offset: number) => {
    const data = await dbUniverse.episodes(series, limit, offset);
    if (!data) throw new Error("episodes:empty");
    return data;
  },
  ["episodes"],
  { revalidate: 3600, tags: ["episode-series", "episodes-by-series"] },
);

export const getEpisodeSeriesCached = unstable_cache(
  async () => {
    const rows = await dbUniverse.episodeSeries();
    if (!rows) throw new Error("episode-series:empty");
    return rows;
  },
  ["episode-series"],
  { revalidate: 3600, tags: ["episode-series"] },
);
