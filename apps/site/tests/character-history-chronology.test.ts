// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  buildChronologicalHistory,
  splitHistoryIntoChapters,
} from "../src/lib/character-history-chronology";

describe("character history chronological interleaving", () => {
  test("interleaves battles inside their matching narrative chapters in chronological order", () => {
    const markdown = `
## Saga Saiyan
Son Goku affronte Raditz puis Vegeta sur Terre.

## Saga Namek & Freezer
Sur la planète Namek, Son Goku atteint le Super Saiyan face à Freezer.

## Saga Majin Buu
Son Goku combat Majin Vegeta puis Kid Buu sur la planète des Kaioshin.
`;
    const chapters = splitHistoryIntoChapters(markdown);
    expect(chapters).toHaveLength(3);

    // Intentionally pass battles out of order
    const entries = buildChronologicalHistory(chapters, [
      { slug: "goku-vs-kid-buu", title: "Son Goku vs Kid Buu", series: "DBZ" },
      { slug: "goku-vs-freezer", title: "Son Goku vs Freezer", series: "DBZ", location: "Namek" },
      { slug: "goku-vs-vegeta", title: "Son Goku vs Vegeta", series: "DBZ", location: "Terre" },
    ]);

    expect(entries).toHaveLength(3);
    expect(entries[0]?.heading).toBe("Saga Saiyan");
    expect(entries[0]?.battles.map((b) => b.slug)).toEqual(["goku-vs-vegeta"]);

    expect(entries[1]?.heading).toBe("Saga Namek & Freezer");
    expect(entries[1]?.battles.map((b) => b.slug)).toEqual(["goku-vs-freezer"]);

    expect(entries[2]?.heading).toBe("Saga Majin Buu");
    expect(entries[2]?.battles.map((b) => b.slug)).toEqual(["goku-vs-kid-buu"]);
  });
});
