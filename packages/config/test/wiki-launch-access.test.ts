// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import { findEntry, isPathPublic, type AccessMode } from "../src/wiki-launch";

test("arc indexes and detail routes inherit saga publication", () => {
  for (const path of ["/wiki/arcs", "/wiki/arcs/red-ribbon"]) {
    expect(findEntry(path)?.key).toBe("sagas");
    expect(isPathPublic(path, { openKeys: [] })).toBe(false);
    expect(isPathPublic(path, { openKeys: ["sagas"] })).toBe(true);
  }
});

test("opening sagas does not bypass a stored audience restriction for arcs", () => {
  for (const mode of ["members", "roles", "admin"] satisfies AccessMode[]) {
    expect(
      isPathPublic("/wiki/arcs/red-ribbon", {
        openKeys: ["sagas"],
        access: { sagas: { mode, roleIds: mode === "roles" ? ["staff-role"] : [] } },
      }),
    ).toBe(false);
  }
});

test("arc route registration does not open unknown neighboring prefixes", () => {
  expect(findEntry("/wiki/arcs-unpublished")).toBeUndefined();
  expect(isPathPublic("/wiki/arcs-unpublished", { openKeys: ["sagas"] })).toBe(false);
});

test("the GIF library inherits the public episode policy, without opening adjacent routes", () => {
  expect(findEntry("/wiki/gifs")?.key).toBe("episodes");
  expect(isPathPublic("/wiki/gifs", { openKeys: [] })).toBe(true);
  expect(isPathPublic("/wiki/gifs-unpublished", { openKeys: [] })).toBe(false);
});

test("canonical dbmedia.fun and short media paths resolve and enforce gating", () => {
  expect(findEntry("https://dbmedia.fun")?.key).toBe("episodes");
  expect(findEntry("https://dbmedia.fun/watch/875")?.key).toBe("episodes");
  expect(findEntry("https://dbmedia.fun/movies")?.key).toBe("movies");
  expect(findEntry("https://dbmedia.fun/movies/broly")?.key).toBe("movies");
  expect(findEntry("https://dbmedia.fun/timeline")?.key).toBe("timeline");
  expect(findEntry("https://dbmedia.fun/manga")?.key).toBe("manga");
  expect(findEntry("/manga")?.key).toBe("manga");
  expect(findEntry("https://dbmedia.fun/databooks")?.key).toBe("databooks");
  expect(findEntry("/databooks/7")?.key).toBe("databooks");
  expect(findEntry("https://dbmedia.fun/music")?.key).toBe("music");
  expect(findEntry("/music")?.key).toBe("music");

  expect(isPathPublic("https://dbmedia.fun", { openKeys: [] })).toBe(true);
  expect(isPathPublic("https://dbmedia.fun/movies", { openKeys: [] })).toBe(true);
  expect(isPathPublic("https://dbmedia.fun/timeline", { openKeys: [] })).toBe(true);
  expect(isPathPublic("https://dbmedia.fun/manga", { openKeys: [] })).toBe(true);
  expect(isPathPublic("/manga", { openKeys: [] })).toBe(true);
  expect(isPathPublic("https://dbmedia.fun/databooks", { openKeys: [] })).toBe(false);
  expect(isPathPublic("https://dbmedia.fun/databooks", { openKeys: ["databooks"] })).toBe(true);
  expect(isPathPublic("/databooks/7", { openKeys: [] })).toBe(false);
  expect(isPathPublic("https://dbmedia.fun/music", { openKeys: [] })).toBe(false);
  expect(isPathPublic("https://dbmedia.fun/music", { openKeys: ["music"] })).toBe(true);
  expect(isPathPublic("https://tv.dragonballfr.com/movies", { openKeys: [] })).toBe(true);
});
