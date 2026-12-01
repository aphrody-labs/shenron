// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  validateEpisodeCompleteness,
  validateMangaVolumeCompleteness,
  validateMovieCompleteness,
} from "../src/lib/media-completeness";

describe("media completeness critical contract (episodes, movies, manga volumes)", () => {
  test("accepts a complete episode with real title, synopsis, and playable source", () => {
    const issues = validateEpisodeCompleteness({
      id: 875,
      title: "Le dieu de la Destruction",
      synopsis: "Quatre ans après la défaite de Majin Buu, Beerus s'éveille après un long sommeil.",
      video_url: "https://cdn.dragonballfr.com/media/episodes/875/source.mp4",
    });
    expect(issues).toEqual([]);
  });

  test("flags an episode without playable source or with placeholder copy as a critical error", () => {
    const issues = validateEpisodeCompleteness({
      id: 999,
      title: "TODO episode",
      synopsis: "Coming soon",
      video_url: null,
      stream_url: null,
      players: [],
    });
    expect(issues.map((i) => i.field)).toEqual(["title", "synopsis", "playback"]);
  });

  test("accepts a complete movie with slug, title, synopsis, poster, and playback", () => {
    const issues = validateMovieCompleteness({
      id: 1,
      slug: "curse-blood-rubies",
      title: "La Légende de Shenron",
      synopsis: "Le roi Gourmes ravage son royaume à la recherche des sept Dragon Balls.",
      poster: "https://cdn.dragonballfr.com/assets/wiki/movies/curse-blood-rubies.webp",
      players: [{ label: "Lecteur 1", url: "https://cdn.dragonballfr.com/media/movies/1.mp4" }],
    });
    expect(issues).toEqual([]);
  });

  test("flags a hollow movie missing poster, synopsis, or playback", () => {
    const issues = validateMovieCompleteness({
      id: 2,
      slug: "hollow-movie",
      title: "Film sans contenu",
      synopsis: "",
      poster: null,
      players: [],
    });
    expect(issues.map((i) => i.field)).toEqual(["synopsis", "poster", "playback"]);
  });

  test("accepts a complete manga volume with slug, title, cover, and real pages", () => {
    const issues = validateMangaVolumeCompleteness({
      id: 1,
      slug: "dragon-ball-tome-1",
      title: "Dragon Ball — Tome 1",
      cover: "https://cdn.dragonballfr.com/assets/dragonballcn/dragonball_jp_original/001.webp",
      pageCount: 192,
    });
    expect(issues).toEqual([]);
  });

  test("flags a hollow manga volume missing cover or readable pages", () => {
    const issues = validateMangaVolumeCompleteness({
      id: 797,
      slug: "empty-volume",
      title: "Tome vide",
      cover: null,
      pageCount: 0,
    });
    expect(issues.map((i) => i.field)).toEqual(["cover", "pages"]);
  });
});
