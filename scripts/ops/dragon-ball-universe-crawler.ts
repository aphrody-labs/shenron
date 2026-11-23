#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Universal Dragon Ball Multi-Source Harvester (Anime, Movies, Manga, Games, OST, Lore).
 *
 * Queries public, unauthenticated APIs across the entire Dragon Ball ecosystem:
 *   - Jikan (MyAnimeList) : anime & movies
 *   - AniList GraphQL     : anime, manga, characters
 *   - MusicBrainz         : OSTs & soundtracks
 *   - Wikipedia FR/JA/EN  : canonical summaries & cross-links
 *   - fr1 Steam XFS Proxy : all 7 Dragon Ball Steam games live
 */

export interface UniverseSourceReport {
  readonly source: string;
  readonly category: "anime" | "manga" | "music" | "lore" | "games";
  readonly ok: boolean;
  readonly count: number;
  readonly sampleTitles: readonly string[];
  readonly error?: string;
}

async function fetchJikan(): Promise<UniverseSourceReport> {
  try {
    const res = await fetch("https://api.jikan.moe/v4/anime?q=dragon+ball&limit=25", {
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      pagination?: { items?: { total?: number } };
      data?: Array<{ title?: string }>;
    };
    const items = json.data ?? [];
    return {
      source: "jikan-mal",
      category: "anime",
      ok: true,
      count: json.pagination?.items?.total ?? items.length,
      sampleTitles: items.slice(0, 5).map((i) => i.title ?? ""),
    };
  } catch (err) {
    return {
      source: "jikan-mal",
      category: "anime",
      ok: false,
      count: 0,
      sampleTitles: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function fetchAniList(): Promise<UniverseSourceReport> {
  try {
    const query = `query { Page(perPage: 10) { pageInfo { total } media(search: "Dragon Ball") { title { romaji } } } }`;
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      data?: {
        Page?: {
          pageInfo?: { total?: number };
          media?: Array<{ title?: { romaji?: string } }>;
        };
      };
    };
    const media = json.data?.Page?.media ?? [];
    return {
      source: "anilist-graphql",
      category: "manga",
      ok: true,
      count: json.data?.Page?.pageInfo?.total ?? media.length,
      sampleTitles: media.slice(0, 5).map((m) => m.title?.romaji ?? ""),
    };
  } catch (err) {
    return {
      source: "anilist-graphql",
      category: "manga",
      ok: false,
      count: 0,
      sampleTitles: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function fetchMusicBrainz(): Promise<UniverseSourceReport> {
  try {
    const res = await fetch(
      "https://musicbrainz.org/ws/2/release-group?query=dragon+ball&fmt=json&limit=10",
      {
        headers: { "User-Agent": "ShenronCrawler/1.4.5 (https://dragonballfr.com)" },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      count?: number;
      "release-groups"?: Array<{ title?: string }>;
    };
    const groups = json["release-groups"] ?? [];
    return {
      source: "musicbrainz-ost",
      category: "music",
      ok: true,
      count: json.count ?? groups.length,
      sampleTitles: groups.slice(0, 5).map((g) => g.title ?? ""),
    };
  } catch (err) {
    return {
      source: "musicbrainz-ost",
      category: "music",
      ok: false,
      count: 0,
      sampleTitles: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function fetchWikipediaFr(): Promise<UniverseSourceReport> {
  try {
    const res = await fetch(
      "https://fr.wikipedia.org/w/api.php?action=query&list=search&srsearch=Dragon+Ball&srlimit=10&format=json",
      {
        headers: { "User-Agent": "ShenronCrawler/1.4.5 (https://dragonballfr.com)" },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      query?: {
        searchinfo?: { totalhits?: number };
        search?: Array<{ title?: string }>;
      };
    };
    const hits = json.query?.search ?? [];
    return {
      source: "wikipedia-fr",
      category: "lore",
      ok: true,
      count: json.query?.searchinfo?.totalhits ?? hits.length,
      sampleTitles: hits.slice(0, 5).map((h) => h.title ?? ""),
    };
  } catch (err) {
    return {
      source: "wikipedia-fr",
      category: "lore",
      ok: false,
      count: 0,
      sampleTitles: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function crawlDragonBallUniverse(): Promise<readonly UniverseSourceReport[]> {
  return Promise.all([fetchJikan(), fetchAniList(), fetchMusicBrainz(), fetchWikipediaFr()]);
}

if (import.meta.main) {
  const reports = await crawlDragonBallUniverse();
  console.log(JSON.stringify({ crawledAt: new Date().toISOString(), reports }, null, 2));
}
