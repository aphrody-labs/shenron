// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { FONT_PRELOADS } from "../src/lib/font-preloads";

const SITE_ROOT = join(import.meta.dir, "..");

describe("Zero-404 & static asset contracts", () => {
  test("every preloaded font exists in apps/site/public", () => {
    expect(FONT_PRELOADS.length).toBeGreaterThan(0);
    for (const rel of FONT_PRELOADS) {
      const pathname = rel.startsWith("http") ? new URL(rel).pathname : rel;
      const diskPath = join(SITE_ROOT, "public", pathname.replace(/^\//, ""));
      expect(existsSync(diskPath)).toBe(true);
    }
  });

  test("every Google Sans Flex @font-face URL in fonts.css exists in apps/site/public", () => {
    const css = readFileSync(join(SITE_ROOT, "src", "app", "fonts.css"), "utf8");
    const matches = [
      ...css.matchAll(/url\((?:https:\/\/dragonballfr\.com)?(\/fonts\/google-sans-flex\/[^)]+)\)/g),
    ].map((m) => m[1]!);
    expect(matches.length).toBeGreaterThan(0);
    for (const rel of matches) {
      const diskPath = join(SITE_ROOT, "public", rel.replace(/^\//, ""));
      expect(existsSync(diskPath)).toBe(true);
    }
  });

  test("/watch redirect page exists and TvWatchView contains no legacy buzzwords", () => {
    const watchPage = join(SITE_ROOT, "src", "app", "watch", "page.tsx");
    expect(existsSync(watchPage)).toBe(true);
    const tvWatch = readFileSync(
      join(SITE_ROOT, "src", "components", "tv", "TvWatchView.tsx"),
      "utf8",
    );
    expect(tvWatch).not.toContain("SOVEREIGN");
  });

  test("TV routes contain no 404 /recherche or /tv/episodes links and filter unplayable episodes", () => {
    const subNav = readFileSync(join(SITE_ROOT, "src", "components", "tv", "TvSubNav.tsx"), "utf8");
    expect(subNav).not.toContain("/recherche");
    expect(existsSync(join(SITE_ROOT, "src", "components", "tv", "TvTopAppBar.tsx"))).toBe(false);

    const seriesEpPage = readFileSync(
      join(SITE_ROOT, "src", "app", "tv", "series", "[slug]", "[number]", "page.tsx"),
      "utf8",
    );
    expect(seriesEpPage).not.toContain("/tv/episodes/");
    expect(seriesEpPage).toContain("resolveEpisodeSeriesCode");

    const epView = readFileSync(join(SITE_ROOT, "src", "app", "tv", "_episode-view.tsx"), "utf8");
    expect(epView).toContain("playableSeriesEpisodes");

    const charsPage = readFileSync(
      join(SITE_ROOT, "src", "app", "wiki", "characters", "(index)", "page.tsx"),
      "utf8",
    );
    expect(charsPage).not.toContain("allowedCharacters");
  });
});
