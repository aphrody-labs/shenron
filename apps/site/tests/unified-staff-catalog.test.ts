// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import { buildUnifiedStaffCatalog, dateStringOf, yearOf } from "../src/lib/unified-staff-catalog";

test("the public staff catalog includes the published article and preserves the biography", () => {
  const actor = {
    slug: "sean-schemmel",
    name: "Sean Schemmel",
    nationality: "en",
    roles: [{ characterName: "Goku", series: "Dragon Ball Z" }],
    biography: "Existing editorial biography.",
    article: "Published film casting evidence.",
  };
  const [published] = buildUnifiedStaffCatalog([], [actor]);
  expect(published?.bioSummary).toContain(actor.biography);
  expect(published?.bioSummary).toContain(actor.article);
  expect(published?.roles).toEqual(actor.roles);
  expect(published?.keyWorks).toContain("Goku");
  expect(published?.wikiLink).toBe("/wiki/contributors/sean-schemmel");
  const [legacy] = buildUnifiedStaffCatalog([], [{ ...actor, article: null }]);
  expect(legacy?.bioSummary).toBe(actor.biography);
  const [duplicate] = buildUnifiedStaffCatalog([], [{ ...actor, article: actor.biography }]);
  expect(duplicate?.bioSummary).toBe(actor.biography);
});

test("yearOf and dateStringOf safely handle Date, string, number, and empty values", () => {
  expect(yearOf(new Date("1955-04-05T00:00:00.000Z"))).toBe("1955");
  expect(yearOf("1955-04-05")).toBe("1955");
  expect(yearOf(1955)).toBe("1955");
  expect(yearOf(Date.UTC(1936, 9, 25))).toBe("1936");
  expect(yearOf(new Date(Number.NaN))).toBeNull();
  expect(yearOf("")).toBeNull();
  expect(yearOf(null)).toBeNull();
  expect(yearOf(undefined)).toBeNull();

  expect(dateStringOf(new Date("1955-04-05T00:00:00.000Z"))).toBe("1955-04-05");
  expect(dateStringOf("2024-03-01")).toBe("2024-03-01");
  expect(dateStringOf(1955)).toBe("1955");
  expect(dateStringOf(new Date(Number.NaN))).toBeNull();
  expect(dateStringOf(null)).toBeNull();
});

test("buildUnifiedStaffCatalog handles Date and numeric birth_date/death_date without throwing", () => {
  const contributor = {
    slug: "akira-toriyama-test",
    name: "Akira Toriyama",
    category: "author",
    birth_date: new Date("1955-04-05T00:00:00.000Z"),
    death_date: new Date("2024-03-01T00:00:00.000Z"),
    biography_fr: "Auteur de Dragon Ball.",
  };
  const voiceActor = {
    slug: "masako-nozawa-test",
    name: "Masako Nozawa",
    nationality: "ja",
    birth_date: new Date("1936-10-25T00:00:00.000Z"),
    roles: [{ characterName: "Son Goku", series: "Dragon Ball" }],
    biography: "Seiyū de Son Goku.",
  };

  const catalog = buildUnifiedStaffCatalog([contributor], [voiceActor]);
  const cEntry = catalog.find((item) => item.slug === contributor.slug);
  const vaEntry = catalog.find((item) => item.slug === voiceActor.slug);

  expect(cEntry?.period).toBe("1955 — 2024");
  expect(vaEntry?.period).toBe("1936 — Présent");
});
