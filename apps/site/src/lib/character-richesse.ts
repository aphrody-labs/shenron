// SPDX-License-Identifier: Apache-2.0

/**
 * character-richesse — classer les personnages par ce que le wiki sait d'eux.
 *
 * La grille de `/wiki/characters` servait les 1 307 fiches dans l'ordre où
 * Postgres les rendait, c'est-à-dire l'ordre d'insertion de l'ingest. Le
 * visiteur qui arrive sur la rubrique tombait donc d'abord sur ce que le wiki
 * connaît le moins : des entrées d'un seul chapitre, ou des figures de jeu vidéo
 * sans une ligne de texte. Goku, Vegeta et Piccolo étaient quelque part plus bas.
 *
 * Ce module note chaque fiche sur ce qui est **mesurable** : la longueur de ce
 * qui est rédigé, le nombre de rubriques, de versions par saga, de
 * transformations, et les champs d'identité renseignés. Aucune notoriété
 * saisie à la main — un classement éditorial se périme et se discute, un
 * classement mesuré se recalcule.
 *
 * Module **pur** : aucun import serveur, aucune requête. Les signaux sont
 * collectés par `dbUniverse.characterRichesse()` (une seule requête agrégée),
 * la note se calcule ici. Séparer les deux permet de tester les pondérations
 * sans base, et de les régler sans toucher au SQL.
 */

/** Ce que la base sait d'un personnage, en brut. */
export interface SignauxRichesse {
  /** Longueur de `db_characters.article`. */
  longueurArticle: number;
  /** Longueur de `db_characters.description`. */
  longueurDescription: number;
  /** Longueur cumulée des `db_wiki_sections.body` de la fiche. */
  longueurSections: number;
  /** Nombre de rubriques `db_wiki_sections`. */
  nbSections: number;
  /** Nombre de versions par saga (`db_character_variants`). */
  nbVariantes: number;
  /** Nombre de transformations rattachées. */
  nbTransformations: number;
  /** Nombre de liens `db_character_techniques`. */
  nbTechniques: number;
  /** Nombre de relations éditoriales (`db_character_relations`). */
  nbRelations?: number;
  /** Nombre d'entrées de puissance (`db_power_levels`). */
  nbPowerLevels?: number;
  /** Nombre de combats documentés (`db_character_variant_battles`). */
  nbBattles?: number;
  /** Nombre d'arcs narratifs (`db_character_arcs`). */
  nbArcs?: number;
  aNomJa: boolean;
  aRace: boolean;
  aKi: boolean;
  aPlaneteOrigine: boolean;
  /**
   * L'illustration vient d'ailleurs que des anciens ingests de wikis
   * (`assets/wiki/characters/cNNN.png`). Ce n'est pas un jugement sur la
   * qualité de l'image : c'est le seul signal disponible qui distingue une
   * fiche dont quelqu'un s'est occupé d'une fiche moissonnée en masse.
   */
  imagePropre: boolean;
  aDebutEpisode: boolean;
  aDebutChapitre: boolean;
}

/**
 * Pondérations et échelles logarithmiques (rendements décroissants).
 *
 * Un plafond linéaire bas (ex. 10 000 signes) écrasait toutes les fiches
 * complètes à égalité exacte. Une courbe `log1p(v) / log1p(echelle)` distingue
 * une fiche étoffée d'une fiche phare tout en empêchant un seul signal massif
 * de dominer la note globale.
 */
export const POIDS = {
  texteMax: 32,
  texteEchelle: 80_000,
  descriptionMax: 6,
  descriptionEchelle: 1_200,
  sectionMax: 14,
  sectionEchelle: 16,
  varianteMax: 12,
  varianteEchelle: 16,
  transformationMax: 10,
  transformationEchelle: 12,
  relationMax: 8,
  relationEchelle: 20,
  battleMax: 8,
  battleEchelle: 20,
  powerLevelMax: 6,
  powerLevelEchelle: 16,
  arcMax: 6,
  arcEchelle: 12,
  /**
   * Les liens perso↔technique sont un import de movesets de jeu, pas un savoir
   * sur l'œuvre (Whis y porte 56 techniques, plus que Goku). Ils comptent peu
   * et saturent vite.
   */
  techniqueMax: 4,
  techniqueEchelle: 12,
  nomJa: 2,
  race: 1,
  ki: 1,
  planeteOrigine: 1,
  imagePropre: 3,
  debutEpisode: 1,
  debutChapitre: 1,
} as const;

/** Note maximale atteignable, utile pour normaliser un affichage. */
export const RICHESSE_MAX =
  POIDS.texteMax +
  POIDS.descriptionMax +
  POIDS.sectionMax +
  POIDS.varianteMax +
  POIDS.transformationMax +
  POIDS.relationMax +
  POIDS.battleMax +
  POIDS.powerLevelMax +
  POIDS.arcMax +
  POIDS.techniqueMax +
  POIDS.nomJa +
  POIDS.race +
  POIDS.ki +
  POIDS.planeteOrigine +
  POIDS.imagePropre +
  POIDS.debutEpisode +
  POIDS.debutChapitre;

function courbe(valeur: number, echelle: number, max: number): number {
  if (valeur <= 0) return 0;
  const ratio = Math.log1p(valeur) / Math.log1p(echelle);
  return ratio >= 1 ? max : max * ratio;
}

/** Note de richesse d'une fiche, dans `[0, RICHESSE_MAX]`. */
export function scoreRichesse(s: SignauxRichesse): number {
  const texte = courbe(s.longueurArticle + s.longueurSections, POIDS.texteEchelle, POIDS.texteMax);
  const description = courbe(s.longueurDescription, POIDS.descriptionEchelle, POIDS.descriptionMax);
  const sections = courbe(s.nbSections, POIDS.sectionEchelle, POIDS.sectionMax);
  const variantes = courbe(s.nbVariantes, POIDS.varianteEchelle, POIDS.varianteMax);
  const transformations = courbe(
    s.nbTransformations,
    POIDS.transformationEchelle,
    POIDS.transformationMax,
  );
  const relations = courbe(s.nbRelations ?? 0, POIDS.relationEchelle, POIDS.relationMax);
  const battles = courbe(s.nbBattles ?? 0, POIDS.battleEchelle, POIDS.battleMax);
  const powerLevels = courbe(s.nbPowerLevels ?? 0, POIDS.powerLevelEchelle, POIDS.powerLevelMax);
  const arcs = courbe(s.nbArcs ?? 0, POIDS.arcEchelle, POIDS.arcMax);
  const techniques = courbe(s.nbTechniques, POIDS.techniqueEchelle, POIDS.techniqueMax);
  const identite =
    (s.aNomJa ? POIDS.nomJa : 0) +
    (s.aRace ? POIDS.race : 0) +
    (s.aKi ? POIDS.ki : 0) +
    (s.aPlaneteOrigine ? POIDS.planeteOrigine : 0) +
    (s.imagePropre ? POIDS.imagePropre : 0) +
    (s.aDebutEpisode ? POIDS.debutEpisode : 0) +
    (s.aDebutChapitre ? POIDS.debutChapitre : 0);

  return (
    texte +
    description +
    sections +
    variantes +
    transformations +
    relations +
    battles +
    powerLevels +
    arcs +
    techniques +
    identite
  );
}

/**
 * Indice de complétude (0–100 %) affiché par la barre de progression d'une carte
 * personnage sur `/wiki/characters`.
 *
 * Contrairement à `scoreRichesse` (qui sert à départager l'ordre de tri avec un
 * plafond théorique exigeant toutes les dimensions), cet indice mesure la
 * complétude réelle atteignable par TOUTE fiche (y compris un personnage sans
 * transformation comme Bulma ou Krilin, ou d'une seule saga comme Cell).
 */
export function computeFicheCompletenessPct(
  s: SignauxRichesse | null | undefined,
  extra: {
    hasCanonicalRace: boolean;
    hasAffiliation: boolean;
    hasImage: boolean;
    hasNameJa: boolean;
  },
): number {
  let pts = 0;

  // 1. Dossier rédactionnel (article + sections + description) — max 45 pts
  if (s) {
    const textChars = s.longueurArticle + s.longueurSections;
    pts += Math.min(30, (textChars / 1800) * 30);
    pts += Math.min(10, (s.longueurDescription / 140) * 10);
    pts += Math.min(5, s.nbSections * 2.5);
  }

  // 2. Identité canonique (race, nom japonais, affiliations, planète/début) — max 25 pts
  if (extra.hasCanonicalRace || s?.aRace) pts += 7;
  if (extra.hasNameJa || s?.aNomJa) pts += 6;
  if (extra.hasAffiliation) pts += 6;
  if (s?.aPlaneteOrigine || s?.aDebutEpisode || s?.aDebutChapitre || s?.aKi) pts += 6;

  // 3. Visuel (artwork ou portrait présent) — 15 pts
  if (extra.hasImage || s?.imagePropre) pts += 15;

  // 4. Liens univers (variantes, relations, combats, techniques, transformations) — max 15 pts
  if (s) {
    const universeSignals =
      s.nbVariantes * 6 +
      s.nbTransformations * 5 +
      s.nbTechniques * 2 +
      (s.nbRelations ?? 0) * 2 +
      (s.nbBattles ?? 0) * 3 +
      (s.nbArcs ?? 0) * 3;
    pts += Math.min(15, universeSignals);
  }

  return Math.max(12, Math.min(100, Math.round(pts)));
}

/**
 * Comparateur de tri « les mieux documentés d'abord ».
 *
 * Le nom départage à note égale : sans lui, les ~400 fiches vides (toutes à 0)
 * se rangeraient dans l'ordre d'insertion, et la fin de liste changerait d'ordre
 * à chaque déploiement — un classement instable donne l'impression d'un bug.
 */
export function comparerRichesse(
  a: { richesse?: number; name: string },
  b: { richesse?: number; name: string },
): number {
  const delta = (b.richesse ?? 0) - (a.richesse ?? 0);
  if (delta !== 0) return delta;
  return a.name.localeCompare(b.name, "fr");
}
