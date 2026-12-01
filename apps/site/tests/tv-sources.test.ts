// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import { tvSourcesForEpisode } from "../src/lib/tv-sources";

const hash = "b".repeat(64);
const empty = { video_url: null, stream_url: null, players: [] };

test("an episode with a CDN hash path returns one direct source", () => {
  const url = `https://cdn.dragonballfr.com/media/episodes/876/${hash}/source.mp4`;
  const sources = tvSourcesForEpisode({ ...empty, id: 876, stream_url: url });
  expect(sources).toHaveLength(1);
  expect(sources[0]).toMatchObject({ type: "direct", url });
});

test("first-party direct streams and playable iframe providers are exposed in order (third-party direct streams skipped)", () => {
  const sources = tvSourcesForEpisode({
    id: 12,
    video_url: "https://example.com/episode.mp4",
    stream_url: `https://cdn.dragonballfr.com/media/episodes/12/${hash}/source.m3u8`,
    players: [
      {
        name: "Player 1",
        provider: "voembed",
        lang: "vostfr",
        embedUrl: "https://vidmoly.biz/embed-abc.html",
      },
      {
        name: "Crunchyroll",
        provider: "crunchyroll",
        embedUrl: "https://www.crunchyroll.com/fr/watch/GE00389318JAJP/battle-of-gods",
      },
      {},
    ],
  });
  expect(sources.map((s) => ({ type: s.type, url: s.url }))).toEqual([
    { type: "direct", url: `https://cdn.dragonballfr.com/media/episodes/12/${hash}/source.m3u8` },
    { type: "iframe", url: "https://vidmoly.biz/embed-abc.html" },
  ]);
});

test("a CDN URL of another episode is rejected", () => {
  const url = `https://cdn.dragonballfr.com/media/episodes/877/${hash}/source.mp4`;
  expect(tvSourcesForEpisode({ ...empty, id: 876, video_url: url })).toEqual([]);
});

test("episode 875 accepts the beerus-01 optimized MP4", () => {
  const url = "https://cdn.dragonballfr.com/media/episodes/beerus-01/optimized-720p.mp4";
  const sources = tvSourcesForEpisode({ ...empty, id: 875, players: [{ embedUrl: url }] });
  expect(sources.map((s) => s.url)).toEqual([url]);
  expect(tvSourcesForEpisode({ ...empty, id: 12, video_url: url })).toEqual([]);
});
