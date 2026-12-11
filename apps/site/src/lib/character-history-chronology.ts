// SPDX-License-Identifier: Apache-2.0

export interface ChronologicalBattle {
  id?: number;
  slug: string;
  title: string;
  titleJa?: string | null;
  series: string;
  location?: string | null;
  winnerName?: string | null;
  climaxSummary?: string | null;
  image?: string | null;
  imageAlt?: string | null;
}

export interface TimelineEra {
  order: number;
  label: string;
  badgeColor: string;
}

const ERA_RULES: ReadonlyArray<{
  order: number;
  label: string;
  badgeColor: string;
  pattern: RegExp;
}> = [
  {
    order: 10,
    label: "Dragon Ball",
    badgeColor: "border-emerald-400/35 bg-emerald-500/15 text-emerald-300",
    pattern:
      /\b(pilaf|ruban rouge|red ribbon|taopaipai|tao pai pai|tenkaichi|baba|piccolo daima|daimao|ma junior|21e|22e|23e|dragon ball \(db\)|enfance|jeunesse)\b/i,
  },
  {
    order: 20,
    label: "DBZ · Saga Saiyan",
    badgeColor: "border-amber-400/35 bg-amber-500/15 text-amber-300",
    pattern: /\b(saiyan|raditz|nappa|saibamen|kaio|kaiô|roi enma|serpent)\b/i,
  },
  {
    order: 30,
    label: "DBZ · Saga Namek & Freezer",
    badgeColor: "border-violet-400/35 bg-violet-500/15 text-violet-300",
    pattern: /\b(namek|freezer|frieza|ginyu|ginue|dodoria|zarbon|kiwi|cui|nail|guru|porunga)\b/i,
  },
  {
    order: 40,
    label: "DBZ · Saga Cyborgs & Cell",
    badgeColor: "border-cyan-400/35 bg-cyan-500/15 text-cyan-300",
    pattern:
      /\b(cyborg|android|cell|c-16|c-17|c-18|c-19|c-20|gero|mecha freezer|trunks du futur|cell games|cell jr)\b/i,
  },
  {
    order: 50,
    label: "DBZ · Saga Majin Buu",
    badgeColor: "border-fuchsia-400/35 bg-fuchsia-500/15 text-fuchsia-300",
    pattern:
      /\b(buu|boo|babidi|dabura|dabra|yakon|pui pui|majin|gotenks|vegito|vegeto|kaioshin|25e|28e|end of z)\b/i,
  },
  {
    order: 60,
    label: "Dragon Ball Daima",
    badgeColor: "border-orange-400/35 bg-orange-500/15 text-orange-300",
    pattern: /\b(daima|gomah|tamagami|neva|glorio|panzy|royaume des d[ée]mons|demon realm)\b/i,
  },
  {
    order: 70,
    label: "Dragon Ball Super",
    badgeColor: "border-sky-400/35 bg-sky-500/15 text-sky-300",
    pattern:
      /\b(super|dbs|beerus|whis|golden freezer|champa|univers 6|hit|goku black|zamasu|tournoi du pouvoir|jiren|kefla|moro|granola|broly|super hero|cell max|beast|ultra instinct|ultra ego)\b/i,
  },
  {
    order: 80,
    label: "Dragon Ball GT",
    badgeColor: "border-rose-400/35 bg-rose-500/15 text-rose-300",
    pattern:
      /\b(gt|dbgt|baby|majuub|super c-17|super 17|omega shenron|dragons mal[ée]fiques|shadow dragon|ssj4|super saiyan 4)\b/i,
  },
];

export function detectTimelineEra(text: string, seriesHint?: string | null): TimelineEra {
  const combined = `${seriesHint ?? ""} ${text}`;
  for (const rule of ERA_RULES) {
    if (rule.pattern.test(combined)) {
      return { order: rule.order, label: rule.label, badgeColor: rule.badgeColor };
    }
  }
  const s = (seriesHint ?? "").toUpperCase();
  if (s === "DB" || s === "DRAGON BALL") {
    return {
      order: 10,
      label: "Dragon Ball",
      badgeColor: "border-emerald-400/35 bg-emerald-500/15 text-emerald-300",
    };
  }
  if (s === "DBZ" || s === "DRAGON BALL Z") {
    return {
      order: 35,
      label: "Dragon Ball Z",
      badgeColor: "border-dbz-orange/40 bg-dbz-orange/15 text-dbz-orange",
    };
  }
  if (s === "DBS" || s === "DRAGON BALL SUPER") {
    return {
      order: 70,
      label: "Dragon Ball Super",
      badgeColor: "border-sky-400/35 bg-sky-500/15 text-sky-300",
    };
  }
  if (s === "DBGT" || s === "DRAGON BALL GT") {
    return {
      order: 80,
      label: "Dragon Ball GT",
      badgeColor: "border-rose-400/35 bg-rose-500/15 text-rose-300",
    };
  }
  if (s.includes("DAIMA")) {
    return {
      order: 60,
      label: "Dragon Ball Daima",
      badgeColor: "border-orange-400/35 bg-orange-500/15 text-orange-300",
    };
  }
  return {
    order: 55,
    label: seriesHint?.trim() || "Chronologie",
    badgeColor: "border-dbz-orange/40 bg-dbz-orange/15 text-dbz-orange",
  };
}

function tokenizeKeywords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .split(/[^a-z0-9]+/)
      .filter(
        (w) => w.length >= 4 && !/^(contre|dans|avec|pour|entre|saga|combat|face|plus)$/.test(w),
      ),
  );
}

export interface HistoryNarrativeChapter {
  id: string;
  heading?: string;
  body: string;
}

/** Splits markdown biography/story into chronological chapters by ## / ### headings. */
export function splitHistoryIntoChapters(markdown: string): HistoryNarrativeChapter[] {
  const trimmed = markdown.trim();
  if (!trimmed) return [];
  const lines = trimmed.split(/\r?\n/);
  const chapters: HistoryNarrativeChapter[] = [];
  let currentHeading: string | undefined;
  let buffer: string[] = [];

  const flush = () => {
    const body = buffer.join("\n").trim();
    if (body || currentHeading) {
      chapters.push({
        id: `chapter-${chapters.length}`,
        heading: currentHeading,
        body,
      });
    }
    buffer = [];
  };

  for (const line of lines) {
    const match = /^#{2,3}\s+(.+)$/.exec(line.trim());
    if (match) {
      flush();
      currentHeading = match[1]!.trim();
    } else {
      buffer.push(line);
    }
  }
  flush();
  return chapters;
}

export interface ChronologicalHistoryEntry {
  id: string;
  era: TimelineEra;
  heading?: string;
  body?: string;
  battles: ChronologicalBattle[];
}

/**
 * Sorts battles chronologically and interleaves each battle directly inside the
 * matching narrative chapter of `Histoire` (by era + keyword overlap), placing
 * any unmatched battles at their exact chronological era slot.
 */
export function buildChronologicalHistory(
  chapters: readonly HistoryNarrativeChapter[],
  battles: readonly ChronologicalBattle[],
): ChronologicalHistoryEntry[] {
  const sortedBattles = [...battles].sort((a, b) => {
    const eraA = detectTimelineEra(
      `${a.title} ${a.location ?? ""} ${a.climaxSummary ?? ""}`,
      a.series,
    );
    const eraB = detectTimelineEra(
      `${b.title} ${b.location ?? ""} ${b.climaxSummary ?? ""}`,
      b.series,
    );
    return eraA.order - eraB.order;
  });

  const chapterEntries: ChronologicalHistoryEntry[] = chapters.map((ch, index) => ({
    id: ch.id || `chapter-${index}`,
    era: detectTimelineEra(`${ch.heading ?? ""} ${ch.body}`),
    heading: ch.heading,
    body: ch.body,
    battles: [],
  }));

  const unmatched: ChronologicalBattle[] = [];

  for (const battle of sortedBattles) {
    const battleText = `${battle.title} ${battle.location ?? ""} ${battle.climaxSummary ?? ""}`;
    const battleEra = detectTimelineEra(battleText, battle.series);
    const battleTokens = tokenizeKeywords(battleText);

    let bestIndex = -1;
    let bestScore = 0;

    chapterEntries.forEach((entry, idx) => {
      const chapterTokens = tokenizeKeywords(`${entry.heading ?? ""} ${entry.body ?? ""}`);
      let overlap = 0;
      for (const tok of battleTokens) {
        if (chapterTokens.has(tok)) overlap += 2;
      }
      const eraMatch = Math.abs(entry.era.order - battleEra.order) <= 10 ? 3 : 0;
      const score = overlap + eraMatch;
      if (score > bestScore && overlap > 0) {
        bestScore = score;
        bestIndex = idx;
      }
    });

    if (bestIndex >= 0) {
      chapterEntries[bestIndex]!.battles.push(battle);
    } else if (chapterEntries.length > 0) {
      // Fallback: place in the closest chronological chapter by era order.
      let closestIdx = 0;
      let minDiff = Number.POSITIVE_INFINITY;
      chapterEntries.forEach((entry, idx) => {
        const diff = Math.abs(entry.era.order - battleEra.order);
        if (diff < minDiff) {
          minDiff = diff;
          closestIdx = idx;
        }
      });
      if (minDiff <= 15) {
        chapterEntries[closestIdx]!.battles.push(battle);
      } else {
        unmatched.push(battle);
      }
    } else {
      unmatched.push(battle);
    }
  }

  if (unmatched.length === 0) return chapterEntries;

  // Group unmatched battles by era and merge them chronologically into the timeline.
  const eraGroups = new Map<string, { era: TimelineEra; battles: ChronologicalBattle[] }>();
  for (const battle of unmatched) {
    const era = detectTimelineEra(
      `${battle.title} ${battle.location ?? ""} ${battle.climaxSummary ?? ""}`,
      battle.series,
    );
    const existing = eraGroups.get(era.label);
    if (existing) existing.battles.push(battle);
    else eraGroups.set(era.label, { era, battles: [battle] });
  }

  const extraEntries: ChronologicalHistoryEntry[] = Array.from(eraGroups.values()).map(
    (group, i) => ({
      id: `chronology-battles-${i}`,
      era: group.era,
      heading: `Affrontements · ${group.era.label}`,
      battles: group.battles,
    }),
  );

  return [...chapterEntries, ...extraEntries].sort((a, b) => a.era.order - b.era.order);
}
