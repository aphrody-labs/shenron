// SPDX-License-Identifier: Apache-2.0
/**
 * Generates `apps/site/src/data/characters/fiches.json` for all 683 characters
 * from the verified catalog snapshot, curated 45-missing fiches, major character
 * overrides, battle catalogues, and primary source references.
 *
 * Usage: bun apps/site/scripts/generate-character-fiches.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  findDecisiveBattlesForCharacter,
  normalizeGenderFr,
  type CharacterFicheBioArc,
  type CharacterFicheCapabilityItem,
  type CharacterFicheDifference,
  type CharacterFicheRecord,
  type CharacterFicheSource,
} from "../src/lib/character-fiches-enrichment";
import { MISSING_45_FICHES } from "./data/missing-45-fiches";
import { MAJOR_CHARACTER_OVERRIDES } from "./data/major-character-overrides";
import { enrichFicheWithCorpus } from "./data/source-corpus-enricher";

interface RawCharacter {
  id: number;
  name: string;
  slug: string;
  name_ja: string | null;
  name_romaji: string | null;
  race: string | null;
  gender: string | null;
  affiliation: string | null;
  description: string | null;
  article: string | null;
  article_sources: Array<{ n?: number; label?: string; url?: string; kind?: string }> | null;
}

function splitSections(md: string): Array<{ heading: string; body: string }> {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const sections: Array<{ heading: string; body: string }> = [];
  let currentHeading = "Présentation";
  let buf: string[] = [];

  for (const line of lines) {
    const m = /^##[ \t]+(.+?)[ \t]*$/.exec(line);
    if (m) {
      if (buf.join("\n").trim()) {
        sections.push({ heading: currentHeading, body: buf.join("\n").trim() });
      }
      currentHeading = m[1].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
      buf = [];
    } else {
      buf.push(line);
    }
  }
  if (buf.join("\n").trim()) {
    sections.push({ heading: currentHeading, body: buf.join("\n").trim() });
  }
  return sections;
}

function extractSubSections(body: string): Array<{ title: string; text: string }> {
  const lines = body.split("\n");
  const subs: Array<{ title: string; text: string }> = [];
  let currentTitle = "";
  let buf: string[] = [];

  for (const line of lines) {
    const m = /^###[ \t]+(.+?)[ \t]*$/.exec(line);
    if (m) {
      if (buf.join("\n").trim()) {
        subs.push({ title: currentTitle, text: buf.join("\n").trim() });
      }
      currentTitle = m[1].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
      buf = [];
    } else {
      buf.push(line);
    }
  }
  if (buf.join("\n").trim()) {
    subs.push({ title: currentTitle, text: buf.join("\n").trim() });
  }
  return subs;
}

function extractCapabilities(body: string): CharacterFicheCapabilityItem[] {
  const items: CharacterFicheCapabilityItem[] = [];
  const lines = body.split("\n");
  for (const raw of lines) {
    const line = raw.trim();
    const bullet = /^(?:[-*•]|\d+\.)\s+\*\*([^*]+)\*\*\s*(?:[:—–-]\s*(.+))?$/.exec(line);
    if (bullet) {
      const titleRaw = bullet[1].trim();
      const jpMatch = /^(.*?)\s*\(([^)]*[\u3040-\u30ff\u4e00-\u9faf][^)]*)\)\s*$/.exec(titleRaw);
      items.push({
        nameFr: jpMatch ? jpMatch[1].trim() : titleRaw,
        nameJa: jpMatch ? jpMatch[2].trim() : undefined,
        description: (bullet[2] ?? "").trim() || "Technique documentée dans la fiche.",
      });
      continue;
    }
    const sub = /^###\s+(.+)$/.exec(line);
    if (sub) {
      const titleRaw = sub[1].trim();
      const jpMatch = /^(.*?)\s*\(([^)]*[\u3040-\u30ff\u4e00-\u9faf][^)]*)\)\s*$/.exec(titleRaw);
      items.push({
        nameFr: jpMatch ? jpMatch[1].trim() : titleRaw,
        nameJa: jpMatch ? jpMatch[2].trim() : undefined,
        description: "",
      });
    } else if (
      items.length > 0 &&
      line &&
      !line.startsWith("#") &&
      !items[items.length - 1].description
    ) {
      items[items.length - 1].description = line;
    }
  }
  return items.slice(0, 24);
}

function extractBirthYear(text: string): string {
  const m = /n[ée]e?\s+(?:sur\s+[^,]+?\s+)?en\s+(?:l['’])?[Aa]n\s+(\d{3,4})/i.exec(text);
  return m ? `An ${m[1]}` : "Non établi";
}

function extractFirstManga(text: string): string | undefined {
  const m = /\b(?:Manga[^,\n)]*?Chapitre\s+\d+|Chapitre\s+\d+(?:\s*,\s*Tome\s+\d+)?)/i.exec(text);
  return m ? m[0].trim() : undefined;
}

function normalizeSources(
  rawSources: RawCharacter["article_sources"],
  charName: string,
): CharacterFicheSource[] {
  const out: CharacterFicheSource[] = [];
  const seen = new Set<string>();
  for (const s of rawSources ?? []) {
    const label = (s.label ?? "").trim();
    if (!label) continue;
    // Skip self-referential generic character links if better sources exist
    if (s.kind === "character" && (rawSources?.length ?? 0) > 1) continue;
    if (seen.has(label)) continue;
    seen.add(label);
    out.push({
      n: out.length + 1,
      label,
      url: s.url || undefined,
      kind: s.kind || "guide",
    });
  }
  if (out.length === 0) {
    out.push({
      n: 1,
      label: `${charName} — Corpus encyclopédique Dragon Ball FR`,
      kind: "guide",
    });
  }
  return out;
}

const snapshotPath = "var/reports/characters-catalog-snapshot.json";
const rawChars = JSON.parse(readFileSync(snapshotPath, "utf8")) as RawCharacter[];

const fiches: Record<number, CharacterFicheRecord> = {};

function normalizeCapabilityItems(
  items: readonly (string | CharacterFicheCapabilityItem)[],
): CharacterFicheCapabilityItem[] {
  return items.map((item) =>
    typeof item === "string" ? { nameFr: item, description: "" } : item,
  );
}

for (const c of rawChars) {
  const missingCurated = MISSING_45_FICHES[c.id];
  const majorOverride = MAJOR_CHARACTER_OVERRIDES[c.id];

  if (missingCurated) {
    fiches[c.id] = enrichFicheWithCorpus(
      {
        ...missingCurated,
        techniques: normalizeCapabilityItems(missingCurated.techniques),
        transformations: normalizeCapabilityItems(missingCurated.transformations),
        slug: c.slug || String(c.id),
      },
      { name: c.name, nameJa: c.name_ja, nameRomaji: c.name_romaji },
    );
    continue;
  }

  const article = c.article ?? "";
  const description = (c.description ?? "").trim();
  const fullText = `${description}\n${article}`;
  const sections = splitSections(article);

  let overviewSummary = description;
  const biographyArcs: CharacterFicheBioArc[] = [];
  const techniques: CharacterFicheCapabilityItem[] = [];
  const transformations: CharacterFicheCapabilityItem[] = [];
  const differencesAndGuides: CharacterFicheDifference[] = [];

  for (const sec of sections) {
    const h = sec.heading.toLowerCase();
    if (h === "présentation" || h === "introduction" || h === "rôle dans l'œuvre") {
      if (!overviewSummary || sec.body.length > overviewSummary.length) {
        overviewSummary = sec.body.split("\n\n")[0] || overviewSummary;
      }
    } else if (
      h.includes("histoire") ||
      h.includes("biographie") ||
      h.includes("contexte") ||
      h.includes("origine") ||
      h.includes("parcours") ||
      h.includes("dragon ball") ||
      h.includes("saga") ||
      h.includes("arc ")
    ) {
      const subs = extractSubSections(sec.body);
      if (subs.length > 0) {
        for (const sub of subs) {
          biographyArcs.push({
            arc: sub.title || sec.heading,
            summary: sub.text,
          });
        }
      } else {
        biographyArcs.push({
          arc: sec.heading,
          summary: sec.body,
        });
      }
    } else if (h.includes("transformation")) {
      transformations.push(...extractCapabilities(sec.body));
    } else if (h.includes("pouvoir") || h.includes("technique") || h.includes("capacit")) {
      techniques.push(...extractCapabilities(sec.body));
    } else if (
      h.includes("anecdote") ||
      h.includes("databook") ||
      h.includes("canon") ||
      h.includes("chōzenshū") ||
      h.includes("chozenshu") ||
      h.includes("différence")
    ) {
      differencesAndGuides.push({
        category:
          h.includes("databook") || h.includes("chōzenshū") || h.includes("canon")
            ? "guide"
            : "manga-vs-anime",
        title: sec.heading,
        detail: sec.body,
      });
    }
  }

  if (biographyArcs.length === 0 && article.trim()) {
    biographyArcs.push({
      arc: "Parcours général",
      summary: article.trim(),
    });
  }

  const sources = normalizeSources(c.article_sources, c.name);
  const decisiveBattles = findDecisiveBattlesForCharacter(c.name, 6);

  if (differencesAndGuides.length === 0) {
    const isAnimeOnly = /exclusif à l['’]anim[ée]|filler|film dbz/i.test(fullText);
    differencesAndGuides.push({
      category: isAnimeOnly ? "anime-exclusive" : "guide",
      title: isAnimeOnly ? "Statut anime / hors-manga" : "Référencement encyclopédique et guides",
      detail: isAnimeOnly
        ? `Selon la hiérarchie canonique de SOUL.md, ${c.name} intervient dans le cadre de l'adaptation animée ou d'un long-métrage officiel.`
        : `Les informations vérifiées de ${c.name} s'appuient sur les œuvres officielles et guides de référence recensés en pied de fiche.`,
      sourceRef: 1,
    });
  }

  const finalOverview = overviewSummary || `${c.name} est un personnage de l'univers Dragon Ball.`;
  const dedupedBioArcs =
    biographyArcs.length > 1 && biographyArcs[0]!.summary.trim() === finalOverview.trim()
      ? biographyArcs.slice(1)
      : biographyArcs;

  const baseRecord: CharacterFicheRecord = {
    id: c.id,
    slug: c.slug || String(c.id),
    infobox: {
      nicknames: [],
      genderFr: normalizeGenderFr(c.gender),
      birthYear: extractBirthYear(fullText),
      deathYear: "Non établi",
      firstAppearance: {
        manga: extractFirstManga(fullText),
      },
    },
    overviewSummary: finalOverview,
    decisiveBattles,
    biographyArcs: dedupedBioArcs,
    techniques,
    transformations,
    equipment: [],
    traits: [],
    differencesAndGuides,
    sources,
  };

  if (majorOverride) {
    if (majorOverride.infobox) {
      baseRecord.infobox = {
        ...baseRecord.infobox,
        ...majorOverride.infobox,
        firstAppearance: {
          ...baseRecord.infobox.firstAppearance,
          ...majorOverride.infobox.firstAppearance,
        },
      };
    }
    if (majorOverride.techniques?.length) {
      const seen = new Set(baseRecord.techniques.map((t) => t.nameFr.toLowerCase()));
      for (const t of majorOverride.techniques) {
        if (!seen.has(t.nameFr.toLowerCase())) baseRecord.techniques.unshift(t);
      }
    }
    if (majorOverride.transformations?.length) {
      const seen = new Set(baseRecord.transformations.map((t) => t.nameFr.toLowerCase()));
      for (const t of majorOverride.transformations) {
        if (!seen.has(t.nameFr.toLowerCase())) baseRecord.transformations.unshift(t);
      }
    }
    if (majorOverride.equipment?.length) {
      baseRecord.equipment = majorOverride.equipment;
    }
    if (majorOverride.traits?.length) {
      baseRecord.traits = majorOverride.traits;
    }
    if (majorOverride.differencesAndGuides?.length) {
      baseRecord.differencesAndGuides = [
        ...majorOverride.differencesAndGuides,
        ...baseRecord.differencesAndGuides,
      ];
    }
  }

  fiches[c.id] = enrichFicheWithCorpus(baseRecord, {
    name: c.name,
    nameJa: c.name_ja,
    nameRomaji: c.name_romaji,
  });
}

mkdirSync("apps/site/src/data/characters", { recursive: true });
const outPath = "apps/site/src/data/characters/fiches.json";
writeFileSync(outPath, JSON.stringify(fiches), "utf8");
console.log(`Generated ${Object.keys(fiches).length} character fiches -> ${outPath}`);
