// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { differences, PROBES } from "./edge-parity";

describe("edge parity comparison", () => {
  const base = { status: 200, type: "text/html", location: "", hash: "a" };

  test("identical observations have no difference", () => {
    expect(differences(base, { ...base }, true)).toEqual([]);
  });

  test("reports status, type and redirect target changes", () => {
    const other = { status: 301, type: "text/plain", location: "https://x/", hash: "a" };
    expect(differences(base, other, false)).toEqual([
      "status 200 vs 301",
      "type text/html vs text/plain",
      "location  vs https://x/",
    ]);
  });

  test("the body is compared only when asked", () => {
    const other = { ...base, hash: "b" };
    expect(differences(base, other, false)).toEqual([]);
    expect(differences(base, other, true)).toEqual(["body differs"]);
  });

  test("every public host of the nginx configuration is probed", () => {
    const hosts = new Set(PROBES.map((p) => p.host));
    for (const host of [
      "dragonballfr.com",
      "wiki.dragonballfr.com",
      "api.dragonballfr.com",
      "tv.dragonballfr.com",
      "games.dragonballfr.com",
      "dev.dragonballfr.com",
      "bot.dragonballfr.com",
    ]) {
      expect(hosts.has(host)).toBe(true);
    }
  });
});
