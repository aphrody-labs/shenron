import type { CanonAnalysisResult } from "@/lib/canon-engine";
import type { CanonPreuves } from "@/lib/canon-preuves";

/** A verdict of the canon engine as an API serves it: its provenance `origine` becomes `origin`. */
export function canonVerdictView(result: CanonAnalysisResult) {
  const { origine, ...verdict } = result;
  return { ...verdict, origin: origine };
}

/**
 * The evidence behind a canon verdict as the API serves it: `plates` (databook plates with
 * their transcription and translation), `records` (wiki records) and `suggestions`, each value
 * under its English name only.
 */
export function canonEvidenceView(
  evidence: Pick<CanonPreuves, "planches" | "fiches" | "suggestions" | "mode" | "judgment">,
) {
  const plates = evidence.planches.map((plate) => ({
    databookId: plate.databookId,
    databookTitle: plate.databookTitre,
    number: plate.numero,
    image: plate.image,
    text: plate.texte,
    textFr: plate.texteFr,
    verified: plate.verifiee,
    href: plate.href,
    score: plate.score,
  }));
  const records = evidence.fiches.map((record) => ({
    kind: record.kind,
    title: record.titre,
    excerpt: record.extrait,
    href: record.href,
    score: record.score,
    image: record.image,
    nameJa: record.nameJa,
  }));
  const suggestions = evidence.suggestions.map((suggestion) => ({
    title: suggestion.titre,
    href: suggestion.href,
  }));
  return {
    ...(evidence.judgment ? { judgment: evidence.judgment } : {}),
    plates,
    records,
    suggestions,
    mode: evidence.mode,
  };
}
