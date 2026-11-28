import { describe, expect, test } from "bun:test";
import {
  buildEnrichedTimeline,
  formatAgeDate,
  mergeSupplementalTimelineEvents,
  PARALLEL_TIMELINES,
  resolveSourceLinks,
  SERIES_ORDER,
  SERIES_STYLES,
} from "../src/lib/timeline-chronology-data";
import {
  mergeEnrichedBattles,
  mergeEnrichedTournaments,
} from "../src/lib/sagas-battles-enrichment";
import type { TimelineEvent, TimelineAtlas } from "@aphrody/shenron-api/contract";
import type { TimelineItem } from "@aphrody/shenron-config/chronology";

const SAMPLE_DB_EVENTS: TimelineEvent[] = [
  {
    id: 10,
    age_year: 749,
    age_month: null,
    age_day: null,
    era: "jeunesse-goku",
    title: "Rencontre de Goku et Bulma : Départ de la quête",
    title_ja: "悟空とブルマ出会う",
    description: "Bulma rencontre Goku.",
    characters_involved: ["Son Goku", "Bulma"],
    source_ref: "Daizenshuu 7",
    canon: true,
    order_idx: 10,
  },
  {
    id: 14,
    age_year: 761,
    age_month: null,
    age_day: null,
    era: "saiyan-namek",
    title: "Arrivée de Raditz et sacrifice héroïque de Goku",
    title_ja: "ラディッツ襲来",
    description: "Raditz arrive sur Terre.",
    characters_involved: ["Son Goku", "Raditz", "Piccolo"],
    source_ref: "Daizenshuu 7",
    canon: true,
    order_idx: 14,
  },
  {
    id: 17,
    age_year: 767,
    age_month: null,
    age_day: null,
    era: "cyborgs-cell",
    title: "Cell Games et réveil du Super Saiyan 2 de Gohan",
    title_ja: "セルゲーム",
    description: "Gohan vainc Cell.",
    characters_involved: ["Son Gohan", "Cell"],
    source_ref: "Daizenshuu 7",
    canon: true,
    order_idx: 17,
  },
];

const SAMPLE_SAGAS: TimelineAtlas["sagas"] = [
  { id: 1, slug: "pilaf", name: "Saga de Pilaf", series: "DB", description: null, image: null },
  { id: 8, slug: "saiyan", name: "Saga Saiyan", series: "DBZ", description: null, image: null },
  { id: 12, slug: "cell", name: "Saga Cell", series: "DBZ", description: null, image: null },
];

const SAMPLE_ARCS: TimelineAtlas["arcs"] = [
  { id: 1, saga_id: 1, slug: "pilaf-quest", name: "Quête des Dragon Balls" },
  { id: 5, saga_id: 8, slug: "raditz-arc", name: "Arc Arrivée de Raditz" },
  { id: 12, saga_id: 12, slug: "cell-games", name: "Cell Games" },
];

const SAMPLE_MEDIA: TimelineItem[] = [
  {
    kind: "episode",
    id: 1,
    href: "/wiki/episodes/1",
    title: "Le secret du Dragon Ball",
    titleJa: null,
    series: "DB",
    era: "DB",
    number: 1,
    date: null,
    image: null,
    hasVf: true,
    hasVostfr: true,
  },
  {
    kind: "episode",
    id: 201,
    href: "/wiki/episodes/201",
    title: "Un guerrier venu de l'espace",
    titleJa: null,
    series: "DBZ",
    era: "DBZ",
    number: 1,
    date: null,
    image: null,
    hasVf: true,
    hasVostfr: true,
  },
];

describe("timeline-chronology-data (Chōzenshū 4 & Daizenshuu 7)", () => {
  test("enrichit les mois/jours et trie strictement par année puis mois", () => {
    const result = buildEnrichedTimeline(SAMPLE_DB_EVENTS, SAMPLE_MEDIA, SAMPLE_SAGAS, SAMPLE_ARCS);

    expect(result.length).toBeGreaterThan(SAMPLE_DB_EVENTS.length);

    // Check strict chronological order
    for (let i = 1; i < result.length; i++) {
      const prev = result[i - 1]!;
      const curr = result[i]!;
      expect(curr.age_year).toBeGreaterThanOrEqual(prev.age_year);
      if (curr.age_year === prev.age_year) {
        expect(curr.age_month ?? 99).toBeGreaterThanOrEqual(prev.age_month ?? 99);
      }
    }

    // Age 749: April discovery comes before September Goku/Bulma meeting
    const age749 = result.filter((e) => e.age_year === 749);
    expect(age749.length).toBe(2);
    expect(age749[0]!.age_month).toBe(4);
    expect(age749[1]!.age_month).toBe(9);
    expect(age749[1]!.age_day).toBe(1);
  });

  test("résout les sagas, arcs et épisodes associés", () => {
    const result = buildEnrichedTimeline(SAMPLE_DB_EVENTS, SAMPLE_MEDIA, SAMPLE_SAGAS, SAMPLE_ARCS);

    const gokuBulma = result.find((e) => e.id === 10)!;
    expect(gokuBulma.resolvedSagas.map((s) => s.slug)).toContain("pilaf");
    expect(gokuBulma.resolvedArcs.map((a) => a.slug)).toContain("pilaf-quest");
    expect(gokuBulma.resolvedMedia.some((m) => m.series === "DB" && m.number === 1)).toBe(true);

    const raditz = result.find((e) => e.id === 14)!;
    expect(raditz.age_month).toBe(10);
    expect(raditz.age_day).toBe(12);
    expect(raditz.resolvedMedia.some((m) => m.series === "DBZ" && m.number === 1)).toBe(true);
  });

  test("couvre toutes les séries avec des couleurs distinctes", () => {
    const colors = new Set(SERIES_ORDER.map((k) => SERIES_STYLES[k].color));
    expect(colors.size).toBe(SERIES_ORDER.length);
  });

  test("inclut toutes les timelines parallèles demandées", () => {
    const ids = new Set(PARALLEL_TIMELINES.map((b) => b.id));
    expect(ids.has("cyborgs-future-trunks")).toBe(true);
    expect(ids.has("cyborgs-cell-timeline")).toBe(true);
    expect(ids.has("cyborgs-unseen")).toBe(true);
    expect(ids.has("dbs-future-zamasu")).toBe(true);
    expect(ids.has("daizenshuu6-movies")).toBe(true);
    expect(ids.has("shin-budokai-another-road")).toBe(true);
    expect(ids.has("xenoverse-1")).toBe(true);
    expect(ids.has("xenoverse-2")).toBe(true);
    expect(ids.has("sdbh-prison-universe")).toBe(true);
    expect(ids.has("sdbh-bigbang-ultragod")).toBe(true);
    expect(ids.has("dragon-ball-online")).toBe(true);
    expect(ids.has("dragon-ball-sd")).toBe(true);
  });

  test("fusionne les événements identiques à la même date", () => {
    const dupes: TimelineEvent[] = [
      ...SAMPLE_DB_EVENTS,
      {
        ...SAMPLE_DB_EVENTS[0]!,
        id: 9999,
        description: "Complément sur la rencontre.",
      },
    ];
    const result = buildEnrichedTimeline(dupes, SAMPLE_MEDIA, SAMPLE_SAGAS, SAMPLE_ARCS);
    const gokuBulmaCount = result.filter(
      (e) => e.age_year === 749 && e.age_month === 9 && e.age_day === 1,
    ).length;
    expect(gokuBulmaCount).toBe(1);
    const merged = result.find((e) => e.id === 10)!;
    expect(merged.description).toContain("Complément sur la rencontre.");
  });

  test("inclut Jaco (Âge 739), les âges des personnages et les citations", () => {
    const result = buildEnrichedTimeline(SAMPLE_DB_EVENTS, SAMPLE_MEDIA, SAMPLE_SAGAS, SAMPLE_ARCS);
    const jaco = result.find((e) => e.age_year === 739 && e.title.includes("Jaco"));
    expect(jaco).toBeDefined();
    expect(jaco!.characterAges.some((a) => a.name === "Bulma" && a.age === "6 ans")).toBe(true);

    const gokuBulma = result.find((e) => e.id === 10)!;
    expect(gokuBulma.characterAges.some((a) => a.name === "Son Goku" && a.age === "12 ans")).toBe(
      true,
    );
    expect(gokuBulma.characterAges.some((a) => a.name === "Bulma" && a.age === "16 ans")).toBe(
      true,
    );
    expect(gokuBulma.quotes.length).toBeGreaterThanOrEqual(1);
  });

  test("formate correctement l'année et le mois en FR, EN et JA", () => {
    expect(formatAgeDate(761, 10, 12, "fr", "Âge")).toBe("Âge 761 · 12 octobre");
    expect(formatAgeDate(761, 10, 12, "en", "Age")).toBe("Age 761 · October 12");
    expect(formatAgeDate(761, 10, 12, "ja", "エイジ")).toBe("エイジ 761 · 10月12日");
  });

  test("résout les liens cliquables vers les databooks et le manga", () => {
    const links = resolveSourceLinks("Chōzenshū 4, p. 14 & Daizenshuu 7, p. 18 & Manga Tome 1");
    expect(links.some((l) => l.href === "/wiki/databooks/19")).toBe(true);
    expect(links.some((l) => l.href === "/wiki/databooks/4")).toBe(true);
    expect(links.some((l) => l.href === "/wiki/manga")).toBe(true);
  });

  test("inclut Garlic Jr., Cooler 1 et Bojack dans la frise principale et place Metal Cooler & les autres films dans daizenshuu6-movies", () => {
    const result = buildEnrichedTimeline(SAMPLE_DB_EVENTS, SAMPLE_MEDIA, SAMPLE_SAGAS, SAMPLE_ARCS);
    expect(result.find((e) => e.id === 9012)).toBeDefined(); // DBGT
    expect(result.find((e) => e.id === 9022)).toBeDefined(); // Garlic Jr. (761)
    expect(result.find((e) => e.id === 9024)).toBeDefined(); // Makyo Star / Garlic Jr. (763)
    expect(result.find((e) => e.id === 9025)).toBeDefined(); // La Revanche de Cooler (764)
    expect(result.find((e) => e.id === 9027)).toBeDefined(); // Paikuhan (767)
    expect(result.find((e) => e.id === 9028)).toBeDefined(); // Bojack (767)
    expect(result.find((e) => e.id === 9031)).toBeDefined(); // Dr. Slump (745)
    expect(result.find((e) => e.id === 9032)).toBeDefined(); // Dr. Slump x DB (750)
    expect(result.find((e) => e.id === 9033)).toBeDefined(); // Neko Majin Z (785)

    const d6Branch = PARALLEL_TIMELINES.find((b) => b.id === "daizenshuu6-movies");
    expect(d6Branch).toBeDefined();
    expect(d6Branch!.chronologicalEvents?.length).toBeGreaterThanOrEqual(12);
    expect(
      d6Branch!.chronologicalEvents?.some(
        (e) => e.movieSlug === "return-of-cooler" && e.title.includes("Metal Cooler"),
      ),
    ).toBe(true);
    expect(
      d6Branch!.chronologicalEvents?.every(
        (e) => typeof e.movieSlug === "string" && e.movieSlug.length > 0,
      ),
    ).toBe(true);
  });

  test("inclut les origines du Royaume des Démons (Neva/Tamagami) et Marba créatrice de Majin Buu", () => {
    const withBuu: TimelineEvent[] = [
      ...SAMPLE_DB_EVENTS,
      {
        id: 2,
        age_year: -5000000,
        age_month: null,
        age_day: null,
        era: "pre-history",
        title: "Menace de Majin Buu et massacre des Kaïōshins",
        title_ja: null,
        description: "Ancienne description.",
        characters_involved: ["Bibidi", "Majin Buu"],
        source_ref: "Daizenshuu 7",
        canon: true,
        order_idx: 2,
      },
    ];
    const result = buildEnrichedTimeline(withBuu, SAMPLE_MEDIA, SAMPLE_SAGAS, SAMPLE_ARCS);
    const buuEv = result.find((e) => e.id === 2)!;
    expect(buuEv.description).toContain("Marba");
    expect(buuEv.quotes.some((q) => q.text.includes("Marba"))).toBe(true);

    const makaiOrigins = result.find((e) => e.id === 9030);
    expect(makaiOrigins).toBeDefined();
    expect(makaiOrigins!.description).toContain("Neva");
    expect(makaiOrigins!.description).toContain("Tamagami");
  });

  test("mergeEnrichedBattles complète les combats manquants (Daima, GT, DBS Manga, DB) sans doublon", () => {
    const sagas = [
      { id: 100, slug: "daima", name: "Saga Daima", series: "DB_DAIMA", order_idx: 1 },
      { id: 101, slug: "gt-baby", name: "Saga Baby", series: "DBGT", order_idx: 2 },
      { id: 102, slug: "moro", name: "Saga Moro", series: "DBS_MANGA", order_idx: 3 },
      { id: 103, slug: "saiyan", name: "Saga Saiyans", series: "DBZ", order_idx: 4 },
      { id: 104, slug: "retour_sur_terre", name: "Retour sur Terre", series: "DBZ", order_idx: 5 },
      { id: 105, slug: "black-frieza", name: "Black Freezer", series: "DBS_MANGA", order_idx: 6 },
    ] as never[];
    const arcs = [{ id: 200, slug: "raditz-arc", name: "Arrivée de Raditz", saga_slug: "saiyan" }];
    const merged = mergeEnrichedBattles([], sagas, arcs);
    expect(merged.length).toBeGreaterThanOrEqual(70);
    expect(merged.some((b) => b.slug === "goku-mini-vs-tamagami-3" && b.saga_id === 100)).toBe(
      true,
    );
    expect(
      merged.some((b) => b.slug === "goku-ssj4-vs-baby-vegeta-oozaru" && b.saga_id === 101),
    ).toBe(true);
    expect(merged.some((b) => b.slug === "goku-ui-vegeta-ssbe-vs-moro" && b.saga_id === 102)).toBe(
      true,
    );
    expect(
      merged.some(
        (b) =>
          b.slug === "goku-piccolo-vs-raditz-sacrifice" && b.saga_id === 103 && b.arc_id === 200,
      ),
    ).toBe(true);
    expect(
      merged.some((b) => b.slug === "trunks-futur-vs-mecha-freezer-roi-cold" && b.saga_id === 104),
    ).toBe(true);
    expect(
      merged.some((b) => b.slug === "gohan-beast-vs-goku-ui-chapitre-103" && b.saga_id === 105),
    ).toBe(true);

    // Unique slugs & IDs across all supplemental battles
    const slugs = merged.map((b) => b.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const ids = merged.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);

    // No duplicate when already present
    const existing = [merged[0]!];
    const mergedAgain = mergeEnrichedBattles(existing, sagas, arcs);
    expect(mergedAgain.filter((b) => b.slug === existing[0]!.slug).length).toBe(1);
  });

  test("mergeEnrichedTournaments et mergeSupplementalTimelineEvents complètent sans doublon", () => {
    const tournaments = mergeEnrichedTournaments([]);
    expect(tournaments.some((t) => t.slug === "tournoi-au-dela-anoyoichi")).toBe(true);
    expect(tournaments.some((t) => t.slug === "25e-tenkaichi-budokai-junior")).toBe(true);
    const dedupedT = mergeEnrichedTournaments([tournaments[0]!]);
    expect(dedupedT.filter((t) => t.slug === tournaments[0]!.slug).length).toBe(1);

    const events = mergeSupplementalTimelineEvents([] as TimelineEvent[]);
    expect(events.length).toBeGreaterThan(20);
    expect(events.some((e) => e.age_year === 775)).toBe(true);
    expect(events.some((e) => e.age_year === 783)).toBe(true);
  });
});
