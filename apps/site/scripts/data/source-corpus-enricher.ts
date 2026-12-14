// SPDX-License-Identifier: Apache-2.0
/**
 * Cross-references all 683 character fiches against the repository's primary
 * local corpora:
 *   - 463 interviews (`apps/site/src/data/interviews/all.json`)
 *   - Verified canon facts (`plugin/skills/dragon-ball/references/faits.json`)
 *   - Canonical JA/FR/EN lexicon (`data/lexicon/terms.json`)
 */
import { readFileSync } from "node:fs";
import type {
  CharacterFicheCapabilityItem,
  CharacterFicheDifference,
  CharacterFicheRecord,
  CharacterFicheSource,
} from "../../src/lib/character-fiches-enrichment";

interface RawInterview {
  slug: string;
  titleFr?: string;
  publication?: string;
  date?: string;
  topics?: string[];
  summaryFr?: string;
  textFr?: string;
}

interface RawPowerEntry {
  personnage: string;
  saga: string;
  etat: string;
  puissance: number | string;
  mesure_au_scouter?: boolean;
  source: string;
  rang_canon?: string;
}

interface RawDeclaration {
  id: string;
  source: string;
  texte_fr?: string;
  attribution?: string;
}

interface RawFaitsTechnique {
  nom: string;
  ja?: string;
  lecture?: string;
  source?: string;
}

interface RawLexiconTerm {
  id: string;
  kind: string;
  ja?: string;
  fr?: string;
  en?: string;
}

const interviews: RawInterview[] = JSON.parse(
  readFileSync("apps/site/src/data/interviews/all.json", "utf8"),
);
const faits = JSON.parse(
  readFileSync("plugin/skills/dragon-ball/references/faits.json", "utf8"),
) as {
  donnees: {
    techniques?: Record<string, RawFaitsTechnique>;
    puissances_officielles?: Record<string, RawPowerEntry>;
    declarations_auteur?: Record<string, RawDeclaration>;
  };
};
const lexiconRaw = JSON.parse(readFileSync("data/lexicon/terms.json", "utf8")) as
  | RawLexiconTerm[]
  | { terms: RawLexiconTerm[] };
const lexiconTerms: RawLexiconTerm[] = Array.isArray(lexiconRaw)
  ? lexiconRaw
  : (lexiconRaw.terms ?? []);

const powerEntries = Object.values(faits.donnees.puissances_officielles ?? {});
const authorDeclarations = Object.values(faits.donnees.declarations_auteur ?? {});
const faitTechniques = Object.values(faits.donnees.techniques ?? {});

const AMBIGUOUS_SHORT_NAMES = new Set([
  "pan",
  "mai",
  "hit",
  "bot",
  "rin",
  "chi",
  "tao",
  "bee",
  "shu",
  "fan",
  "son",
  "roi",
  "dieu",
]);

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildNameAliases(name: string, nameRomaji?: string | null): string[] {
  const aliases = new Set<string>();
  const clean = name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
  if (clean.length >= 4 && !AMBIGUOUS_SHORT_NAMES.has(clean.toLowerCase())) {
    aliases.add(clean);
  } else if (clean.length >= 3 && /^[A-ZÉÈÊÀÂÎÏÔÙÛÜÇ]/.test(clean)) {
    aliases.add(clean);
  }
  if (nameRomaji) {
    const r = nameRomaji.replace(/\s*\([^)]*\)\s*/g, " ").trim();
    if (r.length >= 4 && !AMBIGUOUS_SHORT_NAMES.has(r.toLowerCase())) aliases.add(r);
  }
  const lower = clean.toLowerCase();
  if (lower === "son goku" || lower === "goku") {
    aliases.add("Son Goku");
    aliases.add("Gokū");
  } else if (lower === "vegeta" || lower === "végéta") {
    aliases.add("Vegeta");
    aliases.add("Végéta");
  } else if (lower === "freezer" || lower === "frieza") {
    aliases.add("Freezer");
    aliases.add("Frieza");
  } else if (lower === "krilin" || lower === "kuririn") {
    aliases.add("Krilin");
    aliases.add("Kuririn");
  } else if (lower === "majin buu" || lower === "boo") {
    aliases.add("Majin Boo");
    aliases.add("Majin Buu");
  } else if (lower === "tortue géniale" || lower === "kamé sennin") {
    aliases.add("Tortue Géniale");
    aliases.add("Kamé Sennin");
  } else if (lower === "c-18" || lower === "n°18") {
    aliases.add("C-18");
    aliases.add("N°18");
  } else if (lower === "c-17" || lower === "n°17") {
    aliases.add("C-17");
    aliases.add("N°17");
  } else if (lower === "c-16" || lower === "n°16") {
    aliases.add("C-16");
    aliases.add("N°16");
  } else if (lower === "mr. satan" || lower === "hercule") {
    aliases.add("Mr. Satan");
  }
  return [...aliases];
}

function buildSearchRegex(aliases: string[]): RegExp | null {
  const valid = aliases.filter((a) => a.length >= 3);
  if (valid.length === 0) return null;
  const pattern = valid.map(escapeRegex).join("|");
  return new RegExp(`(?<!\\p{L})(?:${pattern})(?!\\p{L})`, "u");
}

function addSource(
  sources: CharacterFicheSource[],
  label: string,
  kind: string,
  url?: string,
): number {
  const existing = sources.find(
    (s) => s.label.toLowerCase() === label.toLowerCase() || (url && s.url && s.url === url),
  );
  if (existing) return existing.n;
  const n = sources.length + 1;
  sources.push({ n, label, kind, url });
  return n;
}

function extractMatchingParagraph(text: string, re: RegExp): string | null {
  const paras = text
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((p) =>
      p
        .replace(/^#+\s*/gm, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter((p) => p.length >= 60 && !p.startsWith("!["));
  for (const p of paras) {
    if (re.test(p)) {
      return p.length > 340 ? `${p.slice(0, 337).replace(/\s+\S*$/, "")}…` : p;
    }
  }
  return null;
}

const lexiconByFrLower = new Map<string, RawLexiconTerm>();
for (const term of lexiconTerms) {
  if (term.fr) {
    lexiconByFrLower.set(term.fr.trim().toLowerCase(), term);
  }
}

export function enrichFicheWithCorpus(
  fiche: CharacterFicheRecord,
  meta: { name: string; nameJa?: string | null; nameRomaji?: string | null },
): CharacterFicheRecord {
  const aliases = buildNameAliases(meta.name, meta.nameRomaji);
  const nameRe = buildSearchRegex(aliases);
  const sources = [...fiche.sources];
  const diffs = [...fiche.differencesAndGuides];
  const techniques = [...fiche.techniques];
  const seenTitles = new Set(diffs.map((d) => (d.title ?? "").toLowerCase()));
  let addedRichGuide = false;

  // 1. Official Battle Powers from Daizenshuu / Manga / SEG (`faits.json`)
  if (nameRe) {
    const matchedPowers = powerEntries.filter((p) => {
      const target = p.personnage.toLowerCase();
      return aliases.some(
        (a) => target === a.toLowerCase() || target.startsWith(`${a.toLowerCase()} (`),
      );
    });
    if (matchedPowers.length > 0 && !seenTitles.has("puissances officielles mesurées")) {
      const lines = matchedPowers
        .slice(0, 6)
        .map(
          (p) =>
            `• ${p.saga} (${p.etat}) : **${p.puissance.toLocaleString("fr-FR")}** — ${p.source}`,
        );
      const refN = addSource(
        sources,
        `Chiffres officiels de puissance (${matchedPowers[0]!.source})`,
        "guide",
      );
      diffs.unshift({
        category: "guide",
        title: "Puissances officielles mesurées",
        detail: lines.join("\n"),
        sourceRef: refN,
      });
      seenTitles.add("puissances officielles mesurées");
      addedRichGuide = true;
    }
  }

  // 2. Toriyama Tankōbon / Databook Declarations (`faits.json`)
  if (nameRe) {
    let declCount = 0;
    for (const decl of authorDeclarations) {
      if (declCount >= 2) break;
      const body = decl.texte_fr ?? "";
      if (!body || !nameRe.test(body)) continue;
      const title = `Déclaration d'Akira Toriyama (${decl.id.replace(/-/g, " ")})`;
      if (seenTitles.has(title.toLowerCase())) continue;
      const excerpt = body.length > 340 ? `${body.slice(0, 337).replace(/\s+\S*$/, "")}…` : body;
      const refN = addSource(sources, decl.source, "interview");
      diffs.push({
        category: "interview",
        title,
        detail: `« ${excerpt} »`,
        sourceRef: refN,
      });
      seenTitles.add(title.toLowerCase());
      declCount++;
      addedRichGuide = true;
    }
  }

  // 3. Cross-referenced Official Interviews (`apps/site/src/data/interviews/all.json`)
  if (nameRe && aliases.some((a) => a.length >= 4)) {
    let ivCount = 0;
    for (const iv of interviews) {
      if (ivCount >= 3) break;
      const titleFr = iv.titleFr?.trim() || iv.slug;
      const summaryFr = iv.summaryFr?.trim() || "";
      const textFr = iv.textFr?.trim() || "";
      const inTitleOrSummary = nameRe.test(titleFr) || nameRe.test(summaryFr);
      const matchedPara = inTitleOrSummary
        ? summaryFr || extractMatchingParagraph(textFr, nameRe)
        : extractMatchingParagraph(textFr, nameRe);
      if (!matchedPara) continue;

      const diffTitle = `Entretien : ${titleFr}`;
      if (seenTitles.has(diffTitle.toLowerCase())) continue;
      const sourceLabel = [titleFr, iv.publication, iv.date].filter(Boolean).join(" — ");
      const refN = addSource(sources, sourceLabel, "interview", `/wiki/interviews/${iv.slug}`);
      diffs.push({
        category: "interview",
        title: diffTitle,
        detail: matchedPara,
        sourceRef: refN,
      });
      seenTitles.add(diffTitle.toLowerCase());
      ivCount++;
      addedRichGuide = true;
    }
  }

  // 4. Enrich technique Japanese kanji/kana & primary databook references from `faits.json` + `lexicon/terms.json`
  const seenTechLower = new Set(
    techniques.map((t) => (t.nameFr ?? "").toLowerCase()).filter(Boolean),
  );
  for (let i = 0; i < techniques.length; i++) {
    const t = techniques[i]!;
    const lower = (t.nameFr ?? "").toLowerCase();
    if (!lower) continue;
    const faitMatch = faitTechniques.find((ft) => ft.nom.toLowerCase() === lower);
    const lexMatch = lexiconByFrLower.get(lower);
    const ja = t.nameJa || faitMatch?.ja || lexMatch?.ja;
    if (ja && !t.nameJa) {
      techniques[i] = { ...t, nameJa: ja };
    }
    if (faitMatch?.source && !t.sourceRef) {
      const refN = addSource(sources, faitMatch.source, "guide");
      techniques[i] = { ...techniques[i]!, sourceRef: refN };
    }
  }

  // 4b. Auto-detect verified techniques from `faits.json` and `lexicon` mentioned in the character's narrative
  const narrativeCorpus = [
    fiche.overviewSummary,
    ...fiche.biographyArcs.map((a) => `${a.arc}\n${a.summary}`),
  ].join("\n");
  for (const ft of faitTechniques) {
    const lower = ft.nom.toLowerCase();
    if (seenTechLower.has(lower) || ft.nom.length < 5) continue;
    const techRe = new RegExp(`(?<!\\p{L})${escapeRegex(ft.nom)}(?!\\p{L})`, "iu");
    if (!techRe.test(narrativeCorpus)) continue;
    const refN = ft.source ? addSource(sources, ft.source, "guide") : undefined;
    techniques.push({
      nameFr: ft.nom,
      nameJa: ft.ja,
      description: `Technique attestée dans le parcours du personnage (${ft.source ?? "Dictionnaire des techniques"}).`,
      ...(refN ? { sourceRef: refN } : {}),
    });
    seenTechLower.add(lower);
  }
  for (const term of lexiconTerms) {
    if (term.kind !== "technique" || !term.fr || term.fr.trim().length < 6) continue;
    const fr = term.fr.trim();
    const lower = fr.toLowerCase();
    if (seenTechLower.has(lower)) continue;
    const techRe = new RegExp(`(?<!\\p{L})${escapeRegex(fr)}(?!\\p{L})`, "u");
    if (!techRe.test(narrativeCorpus)) continue;
    techniques.push({
      nameFr: fr,
      nameJa: term.ja || undefined,
      description: "Technique référencée dans le lexique canonique Dragon Ball FR.",
    });
    seenTechLower.add(lower);
    if (techniques.length >= 24) break;
  }

  // 5. Split overly long single biography arc into clean chronological/thematic accordions
  let biographyArcs = fiche.biographyArcs;
  if (biographyArcs.length === 1 && biographyArcs[0]!.summary.length > 350) {
    const rawBody = biographyArcs[0]!.summary;
    const paragraphs = rawBody
      .replace(/\r\n?/g, "\n")
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    if (paragraphs.length >= 2) {
      const eraLabel = (p: string, idx: number): string => {
        if (/Dragon Ball Daima/i.test(p)) return "Dragon Ball Daima";
        if (
          /Dragon Ball Super|Tournoi du Pouvoir|Univers\s*\d+|Zamasu|Goku Black|Moro|Granola/i.test(
            p,
          )
        )
          return "Dragon Ball Super";
        if (/Majin Buu|Babidi|25e\s+Tenkaichi/i.test(p)) return "Saga Majin Buu";
        if (/Cell|Cyborg|C-17|C-18|Dr\.?\s*Gero/i.test(p)) return "Saga Cyborgs & Cell";
        if (/Namek|Freezer|Ginyu/i.test(p)) return "Saga Namek & Freezer";
        if (/Saiyan|Raditz|Nappa|Vegeta/i.test(p)) return "Saga Saiyans";
        if (/Piccolo Daima[ōo]|Ruban Rouge|Tenkaichi|Dragon Ball/i.test(p))
          return "Dragon Ball (Original)";
        return idx === 0 ? "Origines & Introduction" : `Développement (${idx + 1})`;
      };
      const grouped: Array<{ arc: string; summary: string }> = [];
      for (let idx = 0; idx < paragraphs.length; idx++) {
        const p = paragraphs[idx]!;
        const label = eraLabel(p, idx);
        const last = grouped[grouped.length - 1];
        if (last && last.arc === label) {
          last.summary = `${last.summary}\n\n${p}`;
        } else {
          grouped.push({ arc: label, summary: p });
        }
      }
      if (grouped.length >= 2) {
        biographyArcs = grouped.slice(0, 8);
      }
    }
  }

  // 6. Enrich short overviewSummary from biographyArcs[0] without duplicating
  let overviewSummary = fiche.overviewSummary;
  if (overviewSummary.trim().length < 180 && biographyArcs.length > 0) {
    const firstSent = biographyArcs[0]!.summary
      .replace(/\r\n?/g, " ")
      .replace(/[#*_`]/g, "")
      .trim()
      .split(/(?<=[.!?])\s+/)[0];
    if (
      firstSent &&
      firstSent.length >= 40 &&
      !overviewSummary.toLowerCase().includes(firstSent.slice(0, 30).toLowerCase())
    ) {
      overviewSummary = `${overviewSummary.trim()} ${firstSent}`.trim();
    }
  }

  // 7. Enrich Infobox firstAppearance.guide if cited in sources
  let infobox = fiche.infobox;
  if (!infobox.firstAppearance.guide) {
    const guideMatch = sources.find((s) =>
      /daizenshuu|ch[ōo]zensh[ūu]|super exciting guide|v-jump/i.test(s.label),
    );
    if (guideMatch) {
      infobox = {
        ...infobox,
        firstAppearance: {
          ...infobox.firstAppearance,
          guide: guideMatch.label.slice(0, 90),
        },
      };
    }
  }

  // Remove generic boilerplate guide card if real corpus entries were added
  const cleanedDiffs = addedRichGuide
    ? diffs.filter((d) => d.title !== "Référencement encyclopédique et guides")
    : diffs;

  return {
    ...fiche,
    infobox,
    overviewSummary,
    biographyArcs,
    techniques,
    differencesAndGuides: cleanedDiffs,
    sources,
  };
}
