/**
 * Contributions communautaires — constantes **client-safe** (aucun import
 * Drizzle / server-only) : partagées par le bouton public « Proposer une
 * correction », la route d'API et l'écran de modération.
 *
 * Ce qui est ouvert à la proposition est délibérément étroit : du **texte
 * éditorial**, jamais une image, une clé étrangère, un ordre d'affichage ni un
 * drapeau de visibilité. Un contributeur corrige une phrase ou complète un
 * article ; il ne rebranche pas une fiche sur une autre ni ne masque quoi que
 * ce soit. Élargir cette liste, c'est élargir la surface de dégât d'une
 * proposition acceptée trop vite — le faire colonne par colonne, jamais en bloc.
 */

/**
 * Columns open to proposals, and their format (`long`: multi-line markdown).
 * Label: `field.<column>` in messages/wiki-editorial; hint:
 * `wiki.contributeDialog.fieldHints.<column>` in messages/<locale>.json.
 */
export const CONTRIBUTABLE_COLUMNS: Record<string, { long: boolean }> = {
  article: { long: true },
  description: { long: true },
  synopsis: { long: true },
  body: { long: true },
  summary: { long: true },
  note: { long: true },
  biography: { long: true },
  rulesSummary: { long: true },
  climaxSummary: { long: true },
  rules: { long: true },
  nameJa: { long: false },
  nameRomaji: { long: false },
  titleJa: { long: false },
  titleRomaji: { long: false },
};

/** Une colonne est-elle ouverte aux propositions de la communauté ? */
export function isContributableColumn(col: string): boolean {
  return col in CONTRIBUTABLE_COLUMNS;
}

/** Préfixe de `wiki_contributions.authorId` pour une proposition déposée par un agent. */
export const AGENT_AUTHOR_PREFIX = "agent:";

/** Vrai si l'auteur est un agent (clé d'API), pas un membre : exclu du palmarès public. */
export function isAgentAuthor(authorId: string | null | undefined): boolean {
  return typeof authorId === "string" && authorId.startsWith(AGENT_AUTHOR_PREFIX);
}

/** Bornes de saisie — alignées sur celles de `depose-wiki.ts`. */
export const CONTRIBUTION_MAX = 40_000;
export const CONTRIBUTION_COMMENT_MAX = 1_000;
export const CONTRIBUTION_SOURCES_MAX = 500;

/**
 * Tournures qui annoncent une affirmation non sourcée. Le wiki se rédige sur le
 * manga et les databooks : « probablement » n'y a pas sa place, et le dire au
 * moment de la saisie coûte moins cher que de le refuser après coup.
 * Miroir exact du garde-fou de `scripts/depose-wiki.ts`.
 */
export const TOURNURES_NON_SOURCEES =
  /\b(probablement|sans doute|vraisemblablement|on suppose|il semblerait|peut-être que)\b/i;

export type ContributionStatusKey =
  | "pending"
  | "accepted"
  | "rejected"
  | "superseded"
  | "withdrawn";
