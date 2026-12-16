// SPDX-License-Identifier: Apache-2.0
/**
 * Complete PWS Tiering System (Tier 0 Boundless down to Tier 11-C Hypoverse),
 * Speed Scale, and Dragon Ball Cosmology reference derived from standard PWS rules
 * and Dragon Ball FR multi-source corpus (Manga, Anime DBZ/DBS/GT/Daima, Daizenshuu,
 * Chozenshu, Super Exciting Guide, Jump Gold Selection 5).
 */

export type PwsTierCode =
  | "0"
  | "High 1-A"
  | "1-A"
  | "Low 1-A"
  | "High 1-B"
  | "1-B"
  | "High 1-C"
  | "1-C"
  | "Low 1-C"
  | "2-A"
  | "2-B"
  | "2-C"
  | "Low 2-C"
  | "High 3-A"
  | "3-A"
  | "3-B"
  | "3-C"
  | "4-A"
  | "4-B"
  | "High 4-C"
  | "4-C"
  | "Low 4-C"
  | "High 5-A"
  | "5-A"
  | "5-B"
  | "Low 5-B"
  | "5-C"
  | "High 6-A"
  | "6-A"
  | "High 6-B"
  | "6-B"
  | "Low 6-B"
  | "High 6-C"
  | "6-C"
  | "High 7-A"
  | "7-A"
  | "7-B"
  | "Low 7-B"
  | "High 7-C"
  | "7-C"
  | "Low 7-C"
  | "8-A"
  | "8-B"
  | "High 8-C"
  | "8-C"
  | "9-A"
  | "9-B"
  | "9-C"
  | "10-A"
  | "10-B"
  | "10-C"
  | "11-A"
  | "11-B"
  | "11-C";

export type PwsMajorTierGroup =
  | "tier-0"
  | "tier-1"
  | "tier-2"
  | "tier-3"
  | "tier-4"
  | "tier-5"
  | "tier-6"
  | "tier-7"
  | "tier-8"
  | "tier-9"
  | "tier-10"
  | "tier-11";

export type PwsSpeedTier =
  | "Omniprésent"
  | "Incommensurable"
  | "Infinie"
  | "MFTL+"
  | "MFTL"
  | "FTL+"
  | "FTL"
  | "Relativiste+"
  | "Relativiste"
  | "Sub-Relativiste"
  | "Massivement Hypersonique+"
  | "Massivement Hypersonique"
  | "Hypersonique+"
  | "Hypersonique"
  | "Supersonique+"
  | "Supersonique"
  | "Transsonique"
  | "Subsonique+"
  | "Subsonique"
  | "Surhumain"
  | "Athlétique"
  | "Humain moyen"
  | "Sous-humain"
  | "Immobile";

export interface PwsTierDefinition {
  code: PwsTierCode;
  group: PwsMajorTierGroup;
  nameFr: string;
  nameEn: string;
  dimension?: string;
  energyRange?: string;
  summary: string;
  criteria: string;
  exampleDb?: string;
  badgeCls: string;
  accentHex: string;
}

export const PWS_TIERING_CORE_RULES = [
  {
    title: "Attack Potency (AP) vs Capacité Destructrice (DC)",
    body: "Le Tier mesure l'énergie d'attaque (Attack Potency), pas seulement la zone d'effet (AoE). Blesser ou rivaliser avec un combattant ayant une durabilité de niveau 2-C ou 3-A qualifie au même Tier, même si le coup ne détruit pas l'environnement autour (maîtrise du Ki).",
  },
  {
    title: "Écarts internes & Multiplicateurs (Tier 2 et +)",
    body: "Un même Tier couvre parfois un écart gigantesque entre sa borne basse et sa borne haute. Surtout, à partir du Tier 2 (Low 2-C, 2-C, 2-B, 2-A), les multiplicateurs numériques seuls ne permettent jamais de monter de sous-palier : être ×1 000 plus fort qu'un Low 2-C reste Low 2-C tant qu'on n'affecte pas plusieurs espaces-temps distincts.",
  },
  {
    title: "Univers fini (3-A) vs Espace-Temps 4-D (Low 2-C) vs Macrocosme (2-C)",
    body: "Détruire toute la matière d'un univers 3-D fini (Monde des Vivants Dragon Ball : 4 galaxies/quadrants) = 3-A. Détruire tout le continuum espace-temps 4-D d'un univers = Low 2-C. Détruire un Macrocosme Dragon Ball complet (3 espaces-temps séparés par le Subspace : Monde des Vivants + Autre Monde + Domaine Kaiōshin) = 2-C.",
  },
  {
    title: "Dimensions supérieures (Tier 1 : 5-D, 6-D…)",
    body: "Passer au Tier 1 exige une supériorité d'infini non-dénombrable (axe dimensionnel supérieur significatif : 5-D = Low 1-C comme l'Espace Neutre, 6-D = 1-C comme l'Hypertimeline complète à 2 axes temporels) ou une transcendance qualitative (1-A) indépendante de toute somme quantitative.",
  },
  {
    title: "Hax & Contournement de Tier",
    body: "Un personnage d'un Tier supérieur n'est pas automatiquement invincible face à un Tier inférieur : certains pouvoirs (Hakai, scellement Mafuba, transmutation, manipulation du temps, échange de corps, immortalité) peuvent contourner l'écart de force brute.",
  },
] as const;

export const PWS_TIERING_SYSTEM: readonly PwsTierDefinition[] = [
  // ── Tier 0: Boundless ──
  {
    code: "0",
    group: "tier-0",
    nameFr: "Absolu (Boundless)",
    nameEn: "Boundless",
    dimension: "Au-delà de toute hiérarchie",
    summary:
      "Entités totalement transcendantes à toute extension hiérarchique, ontologie ou distinction d'objets. Elles dépassent entièrement la collection de toutes les qualités possibles (High 1-A+), sont immuables, indivisibles, ineffables et absolument indépassables.",
    criteria:
      "Aucune contradiction interne, aucune limite, aucun pair ou supérieur concevable ; transcende même la logique des mondes possibles.",
    badgeCls: "border-yellow-200/80 bg-yellow-300/25 text-yellow-100",
    accentHex: "#fef08a",
  },
  // ── Tier 1: Higher Infinity ──
  {
    code: "High 1-A",
    group: "tier-1",
    nameFr: "Haut Outerverse",
    nameEn: "High Outerverse level",
    dimension: "Méta-qualitatif",
    summary:
      "Entités opérant sur un cadre méta-qualitatif supérieur qui transcende entièrement toute hiérarchie de couches 1-A. Au sommet (High 1-A+), englobe l'espace logique de tous les mondes logiquement possibles.",
    criteria:
      "Supériorité méta-qualitative sur l'ensemble d'une hiérarchie 1-A (et non un simple échelon supplémentaire dans le même cadre).",
    badgeCls: "border-amber-200/75 bg-amber-300/25 text-amber-100",
    accentHex: "#fde68a",
  },
  {
    code: "1-A",
    group: "tier-1",
    nameFr: "Outerverse",
    nameEn: "Outerverse level",
    dimension: "Supériorité qualitative",
    summary:
      "Existence dans un état ontologique supérieur dépassant toute composition matérielle ou dimensionnelle. Totalement inaccessible à toute somme, union ou extension quantitative d'espaces dimensionnels inférieurs (même High 1-B+).",
    criteria:
      "Transcendance purement qualitative : les réalités inférieures s'effacent littéralement devant cette existence (ex. Transcendance Réalité-Fiction valide).",
    badgeCls: "border-amber-300/75 bg-amber-400/25 text-amber-100",
    accentHex: "#fcd34d",
  },
  {
    code: "Low 1-A",
    group: "tier-1",
    nameFr: "Bas Outerverse",
    nameEn: "Low Outerverse level",
    dimension: "Univers de Von Neumann",
    summary:
      "Puissance à l'échelle de l'Univers de Von Neumann : englobe ou affecte la collection incluant tous les espaces dimensionnels possibles, tout en restant exprimable comme l'union de ces espaces.",
    criteria:
      "Déclarations valides d'être « au-dessus de toutes les dimensions » sans preuve de supériorité ontologique qualitative 1-A.",
    badgeCls: "border-amber-300/70 bg-amber-400/20 text-amber-200",
    accentHex: "#fbbf24",
  },
  {
    code: "High 1-B",
    group: "tier-1",
    nameFr: "Haut Hyperverse",
    nameEn: "High Hyperverse level",
    dimension: "∞-D (Infinité de dimensions)",
    summary:
      "Peut affecter, créer ou détruire de façon significative un espace possédant une infinité dénombrable de dimensions spatiales (ou non-dénombrable pour High 1-B+).",
    criteria:
      "Espace de Hilbert / structures à une infinité d'axes dimensionnels orthogonaux significatifs.",
    badgeCls: "border-orange-300/70 bg-orange-400/20 text-orange-100",
    accentHex: "#fb923c",
  },
  {
    code: "1-B",
    group: "tier-1",
    nameFr: "Hyperverse",
    nameEn: "Hyperverse level",
    dimension: "12-D et + (fini)",
    summary:
      "Peut affecter, créer ou détruire des structures dimensionnelles supérieures situées de 8 niveaux d'infini non-dénombrable jusqu'à tout nombre fini supérieur au-dessus de Low 2-C (R^12 et +).",
    criteria: "Espaces réels de 12 dimensions ou plus (nombre fini).",
    badgeCls: "border-orange-400/70 bg-orange-500/20 text-orange-200",
    accentHex: "#f97316",
  },
  {
    code: "High 1-C",
    group: "tier-1",
    nameFr: "Haut Multivers Complexe",
    nameEn: "High Complex Multiverse level",
    dimension: "10-D à 11-D",
    summary:
      "Peut affecter, créer ou détruire des structures dimensionnelles supérieures correspondant à 10 ou 11 dimensions (R^10 à R^11), soit 6 à 7 ordres d'infini non-dénombrable au-dessus d'un espace-temps 4-D.",
    criteria: "Structures 10-D ou 11-D de taille universelle/cosmologique.",
    badgeCls: "border-rose-300/70 bg-rose-500/20 text-rose-100",
    accentHex: "#fb7185",
  },
  {
    code: "1-C",
    group: "tier-1",
    nameFr: "Multivers Complexe",
    nameEn: "Complex Multiverse level",
    dimension: "6-D à 9-D",
    summary:
      "Peut affecter, créer ou détruire des structures dimensionnelles supérieures de 6 à 9 dimensions (R^6 à R^9), situées 2 à 5 niveaux d'infini non-dénombrable au-dessus d'un continuum espace-temps 4-D.",
    criteria:
      "Affecte une Hypertimeline complète à 2 axes temporels (6-D) englobant l'Espace Neutre 5-D et les 12 Macrocosmes, jusqu'au multivers SDBH/Xenoverse (Faille du Temps 7-D & Monde de Beat 8-D/9-D).",
    exampleDb:
      "Zamasu Infini, Beerus, 12 Anges, Grand Prêtre, Rymus, Zalama, Zen'ō (efface une timeline 6-D), Kid Buu & 28e TB, Élite DBGT (Goku Base GT → Gogeta SSJ4), SDBH / Xenoverse.",
    badgeCls:
      "border-amber-300/80 bg-gradient-to-r from-amber-500/30 to-rose-500/30 text-amber-100",
    accentHex: "#fbbf24",
  },
  {
    code: "Low 1-C",
    group: "tier-1",
    nameFr: "Bas Multivers Complexe",
    nameEn: "Low Complex Multiverse level",
    dimension: "5-D",
    summary:
      "Peut affecter, créer ou détruire des structures de 5 dimensions (R^5), soit un ordre d'infini non-dénombrable au-dessus d'un espace-temps 4-D (ou un nombre non-dénombrable d'univers).",
    criteria:
      "Affecte un espace 5-D significatif (4 axes spatiaux + 1 axe temporel propre) contenant et séparant des Macrocosmes 4-D, ou brise les parois vers un espace super-dimensionnel.",
    exampleDb:
      "Espace Neutre des 12 Univers (5-D), Goku UI Signe/MUI, Jiren, Dieux de la Destruction, Vegetto Blue, Broly & Gogeta Blue, Moro, Granola, Gas, Gohan Beast, Black Freezer.",
    badgeCls: "border-fuchsia-400/75 bg-fuchsia-500/25 text-fuchsia-100",
    accentHex: "#e879f9",
  },
  // ── Tier 2: Multiversal ──
  {
    code: "2-A",
    group: "tier-2",
    nameFr: "Multiversel+",
    nameEn: "Multiverse level+",
    dimension: "∞ univers 4-D (dénombrable)",
    summary:
      "Peut affecter, créer ou détruire de façon significative une infinité dénombrable de continuums espace-temps 4-D séparés les uns des autres.",
    criteria:
      "Attention : un espace infini contenant un nombre fini d'univers n'est PAS 2-A ; il faut une infinité réelle d'espaces-temps distincts.",
    exampleDb: "Timelines infinies de Super Dragon Ball Heroes & Dragon Ball Xenoverse.",
    badgeCls: "border-purple-400/70 bg-purple-500/25 text-purple-100",
    accentHex: "#c084fc",
  },
  {
    code: "2-B",
    group: "tier-2",
    nameFr: "Multiversel",
    nameEn: "Multiverse level",
    dimension: "1 001 à N univers 4-D",
    summary:
      "Peut affecter, créer ou détruire un grand multivers composé de 1 001 jusqu'à n'importe quel nombre fini supérieur de continuums espace-temps séparés.",
    criteria: "Minimum 1 001 continuums espace-temps distincts affectés simultanément.",
    badgeCls: "border-violet-400/70 bg-violet-500/25 text-violet-100",
    accentHex: "#a78bfa",
  },
  {
    code: "2-C",
    group: "tier-2",
    nameFr: "Bas Multiversel",
    nameEn: "Low Multiverse level",
    dimension: "2 à 1 000 univers 4-D",
    summary:
      "Peut affecter, créer ou détruire un petit multivers composé de 2 à 1 000 continuums espace-temps séparés. Dans Dragon Ball, chaque Macrocosme est déjà une structure 2-C (3 espaces-temps distincts séparés par le Subspace).",
    criteria:
      "Destruction ou menace crédible sur 2 à 1 000 espaces-temps séparés (Monde des Vivants + Autre Monde + Domaine Kaiōshin).",
    exampleDb:
      "Buuhan (Vice Shout), Hirudegân, Super Janemba, Gogeta SSJ (Film 12), Daima (Goku SSJ3/SSJ4 / Gomah), Vegetto SSJ, Goku SSJG vs Beerus (3 Univers), DBS (BoG → Super Hero).",
    badgeCls: "border-cyan-400/70 bg-cyan-500/25 text-cyan-100",
    accentHex: "#22d3ee",
  },
  {
    code: "Low 2-C",
    group: "tier-2",
    nameFr: "Universel+",
    nameEn: "Universe level+",
    dimension: "4-D (1 espace-temps)",
    summary:
      "Puissance infiniment supérieure (infini non-dénombrable) au Tier 3 : peut créer, détruire ou affecter l'intégralité d'un continuum espace-temps 4-D de taille universelle (incluant sa dimension temporelle).",
    criteria:
      "Implique la destruction ou rupture du tissu espace-temps 4-D lui-même, pas uniquement de la matière 3-D qu'il contient.",
    exampleDb:
      "Super Buu & Gotenks SSJ3 (bris de la SET), Gohan Ultime, Goku SSJ3 (ébranle l'Autre Monde), Buutenks, Palais de Zen'ō.",
    badgeCls: "border-sky-400/70 bg-sky-500/25 text-sky-100",
    accentHex: "#38bdf8",
  },
  // ── Tier 3: Cosmic ──
  {
    code: "High 3-A",
    group: "tier-3",
    nameFr: "Haut Universel",
    nameEn: "High Universe level",
    dimension: "3-D infini",
    summary:
      "Démontre une énergie infinie sur une échelle 3-D, comme créer/détruire une masse infinie ou affecter un espace 3-D infini (sans affecter de dimension temporelle supérieure).",
    criteria:
      "Énergie 3-D strictement infinie : un multiple fini d'un univers 3-D fini (3-A) n'atteint JAMAIS High 3-A selon les règles VSBW.",
    exampleDb:
      "Réservé aux exploits d'énergie 3-D infinie (non atteint par simple multiplicateur fini sur le Monde des Vivants fini).",
    badgeCls: "border-indigo-400/70 bg-indigo-500/25 text-indigo-100",
    accentHex: "#818cf8",
  },
  {
    code: "3-A",
    group: "tier-3",
    nameFr: "Universel (Univers 3-D fini)",
    nameEn: "Universe level",
    dimension: "3-D fini (Univers observable)",
    energyRange: "≥ 2,825 × 10⁹² J (tout multiple fini)",
    summary:
      "Peut créer ou détruire l'ensemble des corps célestes d'un espace 3-D fini au moins équivalent à l'univers observable par une explosion omnidirectionnelle, sans détruire le continuum espace-temps 4-D.",
    criteria:
      "Destruction de toute la matière d'un univers 3-D fini (Monde des Vivants Dragon Ball). Tout multiple fini au-dessus reste 3-A jusqu'au seuil 4-D (Low 2-C).",
    exampleDb:
      "Freezer 2ème Forme → 100 % (Anime DBZ Ép. 82 & Jump Gold Selection 5), Goku SSJ Namek, Cooler, Cyborgs, Cell, Gohan SSJ2, Broly Z, Bojack, Dabra, Majin Vegeta, Gros Buu.",
    badgeCls: "border-emerald-400/70 bg-emerald-500/25 text-emerald-100",
    accentHex: "#34d399",
  },
  {
    code: "3-B",
    group: "tier-3",
    nameFr: "Multi-Galactique",
    nameEn: "Multi-Galaxy level",
    energyRange: "8,59 × 10⁶⁸ à 2,825 × 10⁹² J",
    summary:
      "Peut créer ou détruire plusieurs galaxies simultanément en prenant en compte l'immense espace intergalactique qui les sépare.",
    criteria:
      "Ne se limite pas à la somme de la matière : couvre la distance entre plusieurs galaxies.",
    badgeCls: "border-teal-400/65 bg-teal-500/20 text-teal-100",
    accentHex: "#2dd4bf",
  },
  {
    code: "3-C",
    group: "tier-3",
    nameFr: "Galactique",
    nameEn: "Galaxy level",
    energyRange: "1,05 × 10⁶⁶ à 8,59 × 10⁶⁸ J",
    summary:
      "Peut créer ou détruire une galaxie entière (centaines de milliards d'étoiles et espace interstellaire inclus).",
    criteria: "Exploit ou calcul couvrant le diamètre complet d'une galaxie.",
    badgeCls: "border-teal-400/60 bg-teal-500/15 text-teal-200",
    accentHex: "#14b8a6",
  },
  // ── Tier 4: Stellar ──
  {
    code: "4-A",
    group: "tier-4",
    nameFr: "Multi-Système Solaire",
    nameEn: "Multi-Solar System level",
    energyRange: "2,01 × 10⁵⁷ à 1,05 × 10⁶⁶ J",
    summary:
      "Peut créer ou détruire plusieurs systèmes solaires ou un ciel étoilé comprenant plusieurs étoiles séparées par des années-lumière.",
    criteria:
      "Deux systèmes solaires ou plus détruits simultanément (ex. taille du 2e et 3e Monde Démoniaque dans Daima).",
    exampleDb: "Structure du Royaume des Démons (Daima), Dead Zone (Garlic Jr. Toei).",
    badgeCls: "border-lime-400/60 bg-lime-500/20 text-lime-100",
    accentHex: "#a3e635",
  },
  {
    code: "4-B",
    group: "tier-4",
    nameFr: "Système Solaire",
    nameEn: "Solar System level",
    energyRange: "2,28 × 10⁴⁵ à 2,01 × 10⁵⁷ J",
    summary:
      "Peut créer ou détruire un système solaire complet (étoile + toutes les planètes jusqu'aux orbites externes, ~1,05 KiloFoe).",
    criteria:
      "Énergie suffisante pour vaporiser un système planétaire complet depuis une planète interne.",
    exampleDb: "Kamehameha de Super Perfect Cell dans le manga original (Tome 35, Ch. 415).",
    badgeCls: "border-lime-400/55 bg-lime-500/15 text-lime-200",
    accentHex: "#84cc16",
  },
  {
    code: "High 4-C",
    group: "tier-4",
    nameFr: "Grande Étoile",
    nameEn: "Large Star level",
    energyRange: "7,6 × 10⁴² à 2,28 × 10⁴⁵ J",
    summary:
      "Peut créer ou détruire une grande étoile massive (très supérieure à la masse solaire).",
    criteria: "Énergie de liaison gravitationnelle d'une étoile géante.",
    badgeCls: "border-yellow-400/55 bg-yellow-500/15 text-yellow-200",
    accentHex: "#eab308",
  },
  {
    code: "4-C",
    group: "tier-4",
    nameFr: "Étoile",
    nameEn: "Star level",
    energyRange: "5,69 × 10⁴¹ à 7,6 × 10⁴² J",
    summary: "Peut créer ou détruire une étoile standard de type Soleil (naine jaune).",
    criteria:
      "Énergie équivalente à l'énergie de liaison gravitationnelle du Soleil (~5,69 × 10⁴¹ J).",
    badgeCls: "border-yellow-400/50 bg-yellow-500/15 text-yellow-200",
    accentHex: "#facc15",
  },
  {
    code: "Low 4-C",
    group: "tier-4",
    nameFr: "Petite Étoile",
    nameEn: "Small Star level",
    energyRange: "3,14 × 10⁴⁰ à 5,69 × 10⁴¹ J",
    summary:
      "Peut créer ou détruire une petite étoile (naine rouge capable de fusionner le protium, ≥ 78 masses de Jupiter).",
    criteria: "Énergie comprise entre 7,505 et 136,066 Quettatons de TNT.",
    exampleDb:
      "Freezer 1ère Forme (530 000 BP) détruisant la Planète Vegeta à gravité ×10 (26,67 Quettatons), Thalès Post-Fruit, Vegeta 250k, Gohan 200k.",
    badgeCls: "border-amber-400/55 bg-amber-500/15 text-amber-200",
    accentHex: "#f59e0b",
  },
  // ── Tier 5: Substellar ──
  {
    code: "High 5-A",
    group: "tier-5",
    nameFr: "Naine Brune",
    nameEn: "Brown Dwarf level",
    energyRange: "6,91 × 10³⁷ à 3,14 × 10⁴⁰ J",
    summary:
      "Peut créer ou détruire une naine brune (objet substellaire de 13 à 78 masses de Jupiter, trop petit pour fusionner l'hydrogène protium). Anciennement nommé « Dwarf Star » avant 2024.",
    criteria: "Énergie comprise entre 16,512 Ronnatons et 7,505 Quettatons de TNT.",
    exampleDb:
      "Roi Vegeta détruisant 3 planètes d'un geste (1,805 Quettatons), Vegeta Saiyan (18 000 BP), Zabon & Dodoria, Commando Ginyu, Nail (42 000), Vegeta Oozaru (180 000).",
    badgeCls: "border-orange-400/60 bg-orange-500/20 text-orange-100",
    accentHex: "#fb923c",
  },
  {
    code: "5-A",
    group: "tier-5",
    nameFr: "Grande Planète",
    nameEn: "Large Planet level",
    energyRange: "1,59 × 10³⁴ à 6,91 × 10³⁷ J",
    summary:
      "Peut créer ou détruire une grande planète géante gazeuse ou de glace (Uranus, Neptune, Saturne, Jupiter).",
    criteria: "Entre 3,8 Yottatons et 16,512 Ronnatons de TNT.",
    badgeCls: "border-orange-400/55 bg-orange-500/15 text-orange-200",
    accentHex: "#f97316",
  },
  {
    code: "5-B",
    group: "tier-5",
    nameFr: "Planétaire",
    nameEn: "Planet level",
    energyRange: "2,49 × 10³² à 1,59 × 10³⁴ J",
    summary:
      "Peut créer ou détruire intégralement une planète de taille terrestre (≥ 59,44 Zettatons de TNT).",
    criteria:
      "Surmonte l'énergie de liaison gravitationnelle de la Terre (2,49 × 10³² J · Seuil officiel ~10 000 BP).",
    exampleDb: "Goku Base Saga Saiyan (8 000+ BP), Bardock (~10 000 BP), Guldo (~10 000 BP).",
    badgeCls: "border-orange-500/55 bg-orange-500/15 text-orange-200",
    accentHex: "#ea580c",
  },
  {
    code: "Low 5-B",
    group: "tier-5",
    nameFr: "Petite Planète",
    nameEn: "Small Planet level",
    energyRange: "1,81 × 10³⁰ à 2,49 × 10³² J",
    summary: "Peut créer ou détruire une petite planète (type Mercure ou Mars).",
    criteria: "Entre 433 Exatons et 59,4 Zettatons de TNT.",
    exampleDb: "Goku & Piccolo 23e TB / début DBZ, Raditz (1 500 BP), Nappa (4 000 BP).",
    badgeCls: "border-amber-500/50 bg-amber-500/15 text-amber-200",
    accentHex: "#d97706",
  },
  {
    code: "5-C",
    group: "tier-5",
    nameFr: "Lunaire",
    nameEn: "Moon level",
    energyRange: "1,24 × 10²⁹ à 1,81 × 10³⁰ J",
    summary:
      "Peut détruire la Lune ou un astre de masse et de proportions équivalentes (≥ 29,6 Exatons).",
    criteria: "Pulvérisation complète d'un satellite naturel de taille lunaire.",
    exampleDb:
      "Tortue Géniale Max Power (21e TB), Piccolo Daimaō, Piccolo détruisant la Lune face à Gohan Oozaru.",
    badgeCls: "border-yellow-500/50 bg-yellow-500/15 text-yellow-200",
    accentHex: "#ca8a04",
  },
  // ── Tier 6: Tectonic ──
  {
    code: "High 6-A",
    group: "tier-6",
    nameFr: "Multi-Continental",
    nameEn: "Multi-Continent level",
    energyRange: "4,435 à 29,6 Exatons",
    summary:
      "Peut détruire plusieurs continents ou ravager l'intégralité de la surface d'une planète.",
    criteria: "Énergie de surface planétaire ou multi-continentale.",
    badgeCls: "border-sky-400/50 bg-sky-500/15 text-sky-200",
    accentHex: "#38bdf8",
  },
  {
    code: "6-A",
    group: "tier-6",
    nameFr: "Continental",
    nameEn: "Continent level",
    energyRange: "760 Teratons à 4,435 Petatons",
    summary: "Peut détruire un continent entier.",
    criteria: "Destruction d'une masse continentale complète.",
    badgeCls: "border-sky-400/50 bg-sky-500/15 text-sky-200",
    accentHex: "#0ea5e9",
  },
  {
    code: "High 6-B",
    group: "tier-6",
    nameFr: "Grand Pays",
    nameEn: "Large Country level",
    energyRange: "100 à 760 Teratons",
    summary: "Peut détruire un grand pays (type Brésil, Chine, États-Unis).",
    criteria: "Calcul validé entre 100 et 760 Teratons de TNT.",
    badgeCls: "border-sky-400/45 bg-sky-500/15 text-sky-200",
    accentHex: "#0284c7",
  },
  {
    code: "6-B",
    group: "tier-6",
    nameFr: "Pays",
    nameEn: "Country level",
    energyRange: "7 à 100 Teratons",
    summary: "Peut détruire un pays entier.",
    criteria: "Entre 7 et 100 Teratons de TNT.",
    badgeCls: "border-sky-400/45 bg-sky-500/15 text-sky-200",
    accentHex: "#0284c7",
  },
  {
    code: "Low 6-B",
    group: "tier-6",
    nameFr: "Petit Pays",
    nameEn: "Small Country level",
    energyRange: "1 à 7 Teratons",
    summary: "Peut détruire un petit pays.",
    criteria: "Entre 1 et 7 Teratons de TNT.",
    badgeCls: "border-sky-400/45 bg-sky-500/15 text-sky-200",
    accentHex: "#0284c7",
  },
  {
    code: "High 6-C",
    group: "tier-6",
    nameFr: "Grande Île",
    nameEn: "Large Island level",
    energyRange: "100 Gigatons à 1 Teraton",
    summary: "Peut détruire une grande île.",
    criteria: "Entre 100 Gigatons et 1 Teraton de TNT.",
    badgeCls: "border-sky-400/45 bg-sky-500/15 text-sky-200",
    accentHex: "#0369a1",
  },
  {
    code: "6-C",
    group: "tier-6",
    nameFr: "Île",
    nameEn: "Island level",
    energyRange: "4,3 à 100 Gigatons",
    summary: "Peut détruire une île complète.",
    criteria: "Entre 4,3 et 100 Gigatons de TNT.",
    badgeCls: "border-sky-400/45 bg-sky-500/15 text-sky-200",
    accentHex: "#0369a1",
  },
  // ── Tier 7: Nuclear ──
  {
    code: "High 7-A",
    group: "tier-7",
    nameFr: "Grande Montagne",
    nameEn: "Large Mountain level",
    energyRange: "1 à 4,3 Gigatons",
    summary: "Peut détruire une très grande montagne ou chaîne montagneuse locale.",
    criteria: "Entre 1 et 4,3 Gigatons de TNT.",
    badgeCls: "border-blue-400/50 bg-blue-500/15 text-blue-200",
    accentHex: "#60a5fa",
  },
  {
    code: "7-A",
    group: "tier-7",
    nameFr: "Montagne",
    nameEn: "Mountain level",
    energyRange: "100 Mégatonnes à 1 Gigatonne",
    summary: "Peut raser ou pulvériser une montagne entière (ex. Mont Fry Pan).",
    criteria: "Entre 100 Mégatonnes et 1 Gigatonne de TNT.",
    badgeCls: "border-blue-400/50 bg-blue-500/15 text-blue-200",
    accentHex: "#3b82f6",
  },
  {
    code: "7-B",
    group: "tier-7",
    nameFr: "Ville",
    nameEn: "City level",
    energyRange: "6,3 à 100 Mégatonnes",
    summary: "Peut détruire une grande ville entière d'une seule attaque.",
    criteria: "Entre 6,3 et 100 Mégatonnes de TNT.",
    badgeCls: "border-blue-400/45 bg-blue-500/15 text-blue-200",
    accentHex: "#2563eb",
  },
  {
    code: "Low 7-B",
    group: "tier-7",
    nameFr: "Petite Ville",
    nameEn: "Small City level",
    energyRange: "1 à 6,3 Mégatonnes",
    summary: "Peut détruire une petite ville.",
    criteria: "Entre 1 et 6,3 Mégatonnes de TNT.",
    badgeCls: "border-blue-400/45 bg-blue-500/15 text-blue-200",
    accentHex: "#2563eb",
  },
  {
    code: "High 7-C",
    group: "tier-7",
    nameFr: "Grand Bourg",
    nameEn: "Large Town level",
    energyRange: "100 kilotonnes à 1 Mégatonne",
    summary: "Peut détruire un grand bourg ou une base militaire entière.",
    criteria: "Entre 100 kt et 1 Mt de TNT.",
    exampleDb: "Battle Jacket du Commandant Black (408 kt), Tao Pai Pai, Général Blue.",
    badgeCls: "border-blue-400/45 bg-blue-500/15 text-blue-200",
    accentHex: "#1d4ed8",
  },
  {
    code: "7-C",
    group: "tier-7",
    nameFr: "Bourg",
    nameEn: "Town level",
    energyRange: "5,8 à 100 kilotonnes",
    summary: "Peut détruire un bourg ou petite agglomération.",
    criteria: "Entre 5,8 et 100 kilotonnes de TNT.",
    badgeCls: "border-blue-400/45 bg-blue-500/15 text-blue-200",
    accentHex: "#1d4ed8",
  },
  {
    code: "Low 7-C",
    group: "tier-7",
    nameFr: "Petit Bourg",
    nameEn: "Small Town level",
    energyRange: "1 à 5,8 kilotonnes",
    summary: "Peut détruire un petit bourg ou village fortifié.",
    criteria: "Entre 1 et 5,8 kilotonnes de TNT.",
    badgeCls: "border-blue-400/45 bg-blue-500/15 text-blue-200",
    accentHex: "#1d4ed8",
  },
  // ── Tier 8: Urban ──
  {
    code: "8-A",
    group: "tier-8",
    nameFr: "Multi-Pâtés de Maisons",
    nameEn: "Multi-City Block level",
    energyRange: "100 tonnes à 1 kilotonne",
    summary: "Peut détruire plusieurs pâtés de maisons urbains simultanément.",
    criteria: "Entre 100 t et 1 kt de TNT.",
    badgeCls: "border-slate-300/45 bg-slate-500/20 text-slate-200",
    accentHex: "#94a3b8",
  },
  {
    code: "8-B",
    group: "tier-8",
    nameFr: "Pâté de Maisons",
    nameEn: "City Block level",
    energyRange: "11 à 100 tonnes",
    summary: "Peut détruire un pâté de maisons urbain entier.",
    criteria: "Entre 11 et 100 tonnes de TNT.",
    exampleDb: "Créatures géantes Megath (Daima, > 11 t).",
    badgeCls: "border-slate-300/45 bg-slate-500/20 text-slate-200",
    accentHex: "#94a3b8",
  },
  {
    code: "High 8-C",
    group: "tier-8",
    nameFr: "Grand Bâtiment",
    nameEn: "Large Building level",
    energyRange: "2 à 11 tonnes",
    summary: "Peut détruire un grand bâtiment ou un gratte-ciel.",
    criteria: "Entre 2 et 11 tonnes de TNT.",
    exampleDb: "Général Blue survivant à une explosion de 3,72 t.",
    badgeCls: "border-slate-300/45 bg-slate-500/20 text-slate-200",
    accentHex: "#94a3b8",
  },
  {
    code: "8-C",
    group: "tier-8",
    nameFr: "Bâtiment",
    nameEn: "Building level",
    energyRange: "0,25 à 2 tonnes",
    summary: "Peut détruire un bâtiment moyen (usine, complexe, arène).",
    criteria: "Entre 0,25 et 2 tonnes de TNT.",
    exampleDb: "Goku 21e TB, Tao Pai Pai lançant un pilier (0,62 t).",
    badgeCls: "border-slate-300/45 bg-slate-500/20 text-slate-200",
    accentHex: "#94a3b8",
  },
  // ── Tier 9: Superhuman ──
  {
    code: "9-A",
    group: "tier-9",
    nameFr: "Petit Bâtiment",
    nameEn: "Small Building level",
    energyRange: "0,005 à 0,25 tonne",
    summary: "Peut détruire une maison, une grande salle ou un véhicule blindé lourd.",
    criteria: "Entre 20,9 Mégajoules et 0,25 tonne de TNT.",
    exampleDb: "Videl, Chi-Chi adulte, Goku enfant contre l'ours géant.",
    badgeCls: "border-zinc-400/45 bg-zinc-500/20 text-zinc-200",
    accentHex: "#a1a1aa",
  },
  {
    code: "9-B",
    group: "tier-9",
    nameFr: "Mur",
    nameEn: "Wall level",
    energyRange: "15 kJ à 20,9 MJ",
    summary:
      "Capable de briser ou pulvériser pierre, béton armé, acier ou rochers massifs à mains nues.",
    criteria: "Entre 15 kilojoules et 20,9 Mégajoules.",
    exampleDb: "Mr. Satan (2,57 MJ), Goku Tome 1 (10,1 MJ en broyant un rocher), Nam.",
    badgeCls: "border-zinc-400/45 bg-zinc-500/20 text-zinc-200",
    accentHex: "#a1a1aa",
  },
  {
    code: "9-C",
    group: "tier-9",
    nameFr: "Rue (Seuil surhumain)",
    nameEn: "Street level",
    energyRange: "300 J à 15 kJ",
    summary:
      "Seuil des capacités humaines maximales : athlètes olympiques, artistes martiaux d'élite et grands prédateurs (ne signifie pas détruire une rue).",
    criteria: "Entre 300 Joules et 15 kilojoules.",
    badgeCls: "border-zinc-400/45 bg-zinc-500/20 text-zinc-200",
    accentHex: "#a1a1aa",
  },
  // ── Tier 10: Human ──
  {
    code: "10-A",
    group: "tier-10",
    nameFr: "Athlète",
    nameEn: "Athlete level",
    energyRange: "100 à 300 J",
    summary: "Humain athlétique, soldat ou combattant entraîné ordinaire.",
    criteria: "Force physique au-dessus de la moyenne humaine.",
    badgeCls: "border-stone-400/40 bg-stone-500/20 text-stone-300",
    accentHex: "#a8a29e",
  },
  {
    code: "10-B",
    group: "tier-10",
    nameFr: "Humain moyen",
    nameEn: "Human level",
    energyRange: "40 à 100 J",
    summary: "Force d'un humain adulte ou adolescent ordinaire sans entraînement martial.",
    criteria: "Civils standards (sans armes ni gadgets).",
    exampleDb: "Bulma, Lemo, Cheelai, civils ordinaires.",
    badgeCls: "border-stone-400/40 bg-stone-500/20 text-stone-300",
    accentHex: "#a8a29e",
  },
  {
    code: "10-C",
    group: "tier-10",
    nameFr: "Sous-humain",
    nameEn: "Below Average Human level",
    energyRange: "< 40 J",
    summary:
      "Êtres nettement sous la force humaine moyenne : jeunes enfants, petits animaux ou créatures très fragiles.",
    criteria: "Force physique inférieure à 40 Joules.",
    exampleDb: "Bee, Marron enfant, Pilaf sans robot.",
    badgeCls: "border-stone-400/40 bg-stone-500/20 text-stone-300",
    accentHex: "#78716c",
  },
  // ── Tier 11: Infinitesimal ──
  {
    code: "11-A",
    group: "tier-11",
    nameFr: "Haut Hypoverse (2-D)",
    nameEn: "High Hypoverse level",
    dimension: "2-D",
    summary:
      "Structures ou entités strictement bidimensionnelles (2-D), infiniment inférieures à tout objet 3-D réel.",
    criteria: "Affecte un univers ou plan 2-D infiniment inférieur à la réalité 3-D.",
    badgeCls: "border-neutral-500/40 bg-neutral-700/25 text-neutral-300",
    accentHex: "#737373",
  },
  {
    code: "11-B",
    group: "tier-11",
    nameFr: "Hypoverse (1-D)",
    nameEn: "Hypoverse level",
    dimension: "1-D",
    summary:
      "Structures unidimensionnelles (1-D), infiniment inférieures aux plans 2-D et à la réalité 3-D.",
    criteria: "Affecte une construction 1-D de n'importe quelle taille.",
    badgeCls: "border-neutral-500/40 bg-neutral-700/25 text-neutral-300",
    accentHex: "#737373",
  },
  {
    code: "11-C",
    group: "tier-11",
    nameFr: "Bas Hypoverse (0-D)",
    nameEn: "Low Hypoverse level",
    dimension: "0-D",
    summary:
      "Structures sans dimension (0-D) ou êtres qualitativement inférieurs à la réalité conventionnelle.",
    criteria: "Niveau le plus bas du Tiering System (0-D).",
    badgeCls: "border-neutral-500/40 bg-neutral-700/25 text-neutral-300",
    accentHex: "#737373",
  },
];

export const PWS_TIER_MAP = new Map<PwsTierCode, PwsTierDefinition>(
  PWS_TIERING_SYSTEM.map((t) => [t.code, t]),
);

export const VALID_PWS_TIER_CODES = new Set<PwsTierCode>(PWS_TIERING_SYSTEM.map((t) => t.code));

/** Major Tier Groups used for the visual Tier List & concise Tier filter */
export interface PwsTierGroupMeta {
  id: PwsMajorTierGroup;
  shortLabel: string;
  label: string;
  accentHex: string;
  badgeCls: string;
}

export const PWS_MAJOR_TIER_GROUPS: readonly PwsTierGroupMeta[] = [
  {
    id: "tier-0",
    shortLabel: "Tier 0",
    label: "Tier 0 · Absolu (Boundless)",
    accentHex: "#fef08a",
    badgeCls: "border-yellow-200/70 bg-yellow-300/20 text-yellow-100",
  },
  {
    id: "tier-1",
    shortLabel: "Tier 1",
    label: "Tier 1 · Multivers Complexe (Low 1-C → 1-C)",
    accentHex: "#fbbf24",
    badgeCls: "border-amber-300/70 bg-amber-400/20 text-amber-100",
  },
  {
    id: "tier-2",
    shortLabel: "Tier 2",
    label: "Tier 2 · Multiversel / Macrocosme (Low 2-C → 2-A)",
    accentHex: "#22d3ee",
    badgeCls: "border-cyan-400/70 bg-cyan-500/20 text-cyan-100",
  },
  {
    id: "tier-3",
    shortLabel: "Tier 3",
    label: "Tier 3 · Cosmique / Univers fini (3-C → High 3-A)",
    accentHex: "#34d399",
    badgeCls: "border-emerald-400/70 bg-emerald-500/20 text-emerald-100",
  },
  {
    id: "tier-4",
    shortLabel: "Tier 4",
    label: "Tier 4 · Stellaire / Solaire (Low 4-C → 4-A)",
    accentHex: "#a3e635",
    badgeCls: "border-lime-400/60 bg-lime-500/20 text-lime-100",
  },
  {
    id: "tier-5",
    shortLabel: "Tier 5",
    label: "Tier 5 · Planétaire / Lunaire (5-C → High 5-A)",
    accentHex: "#fb923c",
    badgeCls: "border-orange-400/60 bg-orange-500/20 text-orange-100",
  },
  {
    id: "tier-6",
    shortLabel: "Tier 6",
    label: "Tier 6 · Tectonique (6-C → High 6-A)",
    accentHex: "#38bdf8",
    badgeCls: "border-sky-400/55 bg-sky-500/15 text-sky-200",
  },
  {
    id: "tier-7",
    shortLabel: "Tier 7",
    label: "Tier 7 · Nucléaire / Montagne (Low 7-C → High 7-A)",
    accentHex: "#60a5fa",
    badgeCls: "border-blue-400/55 bg-blue-500/15 text-blue-200",
  },
  {
    id: "tier-8",
    shortLabel: "Tier 8",
    label: "Tier 8 · Urbain / Bâtiment (8-C → 8-A)",
    accentHex: "#94a3b8",
    badgeCls: "border-slate-400/50 bg-slate-500/20 text-slate-200",
  },
  {
    id: "tier-9",
    shortLabel: "Tier 9",
    label: "Tier 9 · Surhumain / Mur (9-C → 9-A)",
    accentHex: "#a1a1aa",
    badgeCls: "border-zinc-400/50 bg-zinc-500/20 text-zinc-200",
  },
  {
    id: "tier-10",
    shortLabel: "Tier 10",
    label: "Tier 10 · Humain (10-C → 10-A)",
    accentHex: "#a8a29e",
    badgeCls: "border-stone-400/45 bg-stone-500/20 text-stone-300",
  },
  {
    id: "tier-11",
    shortLabel: "Tier 11",
    label: "Tier 11 · Infinitésimal (11-C → 11-A)",
    accentHex: "#737373",
    badgeCls: "border-neutral-500/45 bg-neutral-600/20 text-neutral-300",
  },
];

export const PWS_SPEED_TIERS: readonly { tier: PwsSpeedTier; range: string; note: string }[] = [
  {
    tier: "Omniprésent",
    range: "Partout simultanément",
    note: "État d'existence (ex. Zamasu Infini dans la timeline)",
  },
  {
    tier: "Incommensurable",
    range: "Au-delà du temps linéaire",
    note: "Mouvement dépassant le temps linéaire (Top SDBH / Xenoverse)",
  },
  {
    tier: "Infinie",
    range: "Distance infinie en temps fini",
    note: "Traversée instantanée d'un espace infini (ex. Autre Monde Toei)",
  },
  {
    tier: "MFTL+",
    range: "> 1 000 c",
    note: "Massivement plus rapide que la lumière (DBZ fin / DBS / GT / Anges)",
  },
  {
    tier: "FTL+",
    range: "10 à 100 c",
    note: "Plus de 10 fois la vitesse de la lumière (Namek / Cell)",
  },
  { tier: "FTL", range: "1 à 10 c", note: "Supérieur à la vitesse de la lumière" },
  {
    tier: "Relativiste+",
    range: "0,5 c à 1 c",
    note: "Rayon lunaire de Piccolo début DBZ (0,54 c)",
  },
  {
    tier: "Relativiste",
    range: "0,1 c à 0,5 c",
    note: "Kamehameha lunaire de Tortue Géniale (0,10 c)",
  },
  {
    tier: "Massivement Hypersonique+",
    range: "Mach 1 000 à 8 810",
    note: "Combattants DBZ intermédiaires / Gotenks",
  },
  { tier: "Hypersonique+", range: "Mach 10 à 25", note: "Goku Chemin du Serpent (Mach 16,8)" },
  { tier: "Supersonique", range: "Mach 1,1 à 2,5", note: "21e–22e TB / début DB" },
  { tier: "Subsonique+", range: "171 à 343 m/s", note: "Goku enfant esquivant des balles" },
  { tier: "Humain moyen", range: "5 à 7,7 m/s", note: "Civils ordinaires" },
];

export const DRAGON_BALL_COSMOLOGY_LAYERS = [
  {
    layer: "Hypertimeline complète",
    tier: "1-C (6-D)",
    desc: "Englobe les 12 Macrocosmes, l'Espace Neutre, le Monde du Vide, le Royaume des Démons et le Palais de Zen'ō, avec 2 axes temporels (structure 6-D). Effacée d'un geste par Zen'ō.",
  },
  {
    layer: "Espace Neutre (Conteneur des 12 Macrocosmes)",
    tier: "Low 1-C (5-D)",
    desc: "Sépare les 12 Macrocosmes sur un 5e axe spatial avec son propre axe temporel (Hit utilise son Saut Temporel lors du Tournoi U6/U7).",
  },
  {
    layer: "Macrocosme (ex. Univers 7)",
    tier: "2-C (3 espaces-temps 4-D)",
    desc: "Comprend 3 espaces-temps séparés par le Subspace (sans temps ni espace) : le Monde des Vivants, l'Autre Monde (Paradis, Enfer, Chemin du Serpent) et le Domaine Kaiōshin (1/10e du total).",
  },
  {
    layer: "Monde des Vivants (Univers Mortel)",
    tier: "3-A (Univers 3-D fini)",
    desc: "Divisé en 4 Quadrants / Galaxies (Nord, Sud, Est, Ouest) de taille finie. Freezer 2e Forme & Forme Finale sont déjà cités comme capables de le détruire (Anime DBZ Ep. 82 & Jump Gold Selection 5).",
  },
  {
    layer: "Royaume des Démons (Daima)",
    tier: "4-A (3 Mondes Démoniaques)",
    desc: "Dimension scellée hors du multivers (1er, 2e et 3e Mondes Démoniaques) contenant des planètes géantes High 5-A (Mega & Giga).",
  },
  {
    layer: "Monde du Vide & Subspace",
    tier: "Néant a-dimensionnel",
    desc: "Espaces dépourvus des concepts de temps et d'espace (Arène du Tournoi du Pouvoir ; séparation entre dimensions du Macrocosme).",
  },
] as const;

/** Maps legacy T0-T6 IDs (if present in saved DB overrides) cleanly to exact PwsTierCode */
export function normalizePwsTierCode(raw?: string): PwsTierCode | undefined {
  if (!raw) return undefined;
  if (VALID_PWS_TIER_CODES.has(raw as PwsTierCode)) return raw as PwsTierCode;
  switch (raw) {
    case "tier-0-cosmique":
      return "Low 1-C";
    case "tier-1-divin":
      return "2-C";
    case "tier-2-universel":
      return "2-C";
    case "tier-3-galactique":
      return "2-C";
    case "tier-4-solaire":
      return "3-A";
    case "tier-5-planetaire":
      return "5-B";
    case "tier-6-martial":
      return "8-C";
    default:
      return undefined;
  }
}

export function getPwsTierDefinition(code: PwsTierCode): PwsTierDefinition {
  return PWS_TIER_MAP.get(code) ?? PWS_TIER_MAP.get("8-C")!;
}

/**
 * Deterministic, zero-inversion VSBW + DBFR Cosmology tier mapping for all fighters below the
 * Locked Top 6 (#7..N), derived purely from Dragon Ball Cosmology & verified feats (completely
 * independent of the locked Top 6 meta/crossover entries):
 *
 * - 1-C (6-D..9-D): 11 GoDs (Champa/9 GoDs/Beerus/Quitela), 12 Angels, Daishinkan, Rymus, Zalama,
 *   Zeno, 28th TB, Kid Buu (> Daishinkan), ALL DBGT combatants (Ledgic -> Gogeta SSJ4, strictly
 *   above DBS), and ALL SDBH / Xenoverse (Super Hearts -> Universal Tree -> LB Fusions).
 * - Low 1-C (5-D): Neutral Space / World of Void / Super-Dimensional peak DBS (UI Sign TdP /
 *   Belmod / Jiren / Broly LSSJ / Gogeta Blue / Moro / Granola / Gas / Super Hero / Black Frieza).
 * - 2-C (3..12 4-D Universes): Buuhan (Vice Shout), Hirudegarn, Daima SSJ3/SSJ4/Gomah, Super Janemba,
 *   Gogeta SSJ F12, Vegetto SSJ, BoG SSJG -> RF -> U6 -> Goku Black -> TdP up to SSBE -> Broly SSB.
 * - Low 2-C (1 4-D Space-Time): Super Buu / Gotenks SSJ3 (RoSaT space-time tear), Gohan Ultime,
 *   Goku SSJ3 Final (shakes Afterlife), Buutenks.
 * - 3-A (Finite 3-D Living Universe): Frieza 2nd Form (1M+ BP, DBZ Ep. 82 + Jump Gold Selection 5)
 *   through Namek SSJ, Cooler, Cyborgs, Cell, Gohan SSJ2, Broly Z, Bojack, Dabra, Majin Vegeta, Fat Buu.
 * - Low 4-C (Small Star): Frieza 1st Form (530k BP · 26.67 Quettatons Planet Vegeta), Turles, 200k-250k.
 * - High 5-A (Brown Dwarf): King Vegeta (3 planets wave · 1.805 Quettatons), 13k -> 180k BP.
 * - 5-B (Planet): ~10,000 BP planetary threshold (Goku Base Saiyan 8k+, Bardock, Guldo, Jaco).
 * - Low 5-B (Small Planet): 23rd TB / Piccolo Moon 990 Exatons / Raditz / Nappa / Kaio / Paragus.
 * - 5-C (Moon): Roshi Max Power (29.6 Exatons) -> 22nd TB -> King Piccolo -> Goku 260 BP.
 * - High 7-C (Large Town): Colonel Black Battle Jacket (408 kt) -> Tao Pai Pai -> Post-Karin -> Oozaru Pilaf.
 * - High 8-C (Large Building): General Blue (3.72 t) -> 21st TB Goku/Jackie Chun -> Pre-Karin Red Ribbon.
 * - 8-C (Building): Nam, Krilin 21st TB, Metallic, Old Kai, Bora, Giran.
 * - 9-A (Small Building): Suke, Bacterian, Yamu, Gyumao, Yamcha 21st TB, Pamputt.
 * - 9-B (Wall): Mr. Satan (2.57 MJ), Bandit Bear (1.45 MJ), Videl, Goku Pilaf (10.1 MJ).
 * - 10-A / 10-B / 10-C: Trained humans -> Average civilians -> Below-average / fragile beings.
 */
export function deriveCalibratedPwsTierFromLogPower(
  logPower: number,
  entryId?: string,
): PwsTierCode {
  if (logPower >= 24.9) return "1-C";
  if (logPower >= 21.0) return "Low 1-C";
  if (logPower >= 13.45) return "2-C";
  if (logPower >= 13.05) return "Low 2-C";
  if (logPower >= 5.95) return "3-A";
  if (logPower >= 5.28) return "Low 4-C";
  if (logPower >= 4.08) return "High 5-A";
  if (logPower >= 3.66) return "5-B";
  if (logPower >= 2.43) return "Low 5-B";
  if (logPower >= 2.04) return "5-C";
  if (logPower >= 1.565) return "High 7-C";
  if (logPower >= 1.44) return "High 8-C";
  if (logPower >= 1.29) return "8-C";
  if (logPower >= 1.01) return "9-A";
  if (entryId === "wiki-char-mr-satan" || logPower >= 0.822) return "9-B";
  if (logPower >= 0.74) return "10-A";
  if (logPower >= 0.56) return "10-B";
  return "10-C";
}

/**
 * Derives an accurate PWS Tier (11-C to 1-C) for any Dragon Ball entry using:
 * - Dragon Ball Cosmology (6-D..9-D Hypertimeline/SDBH, 5-D Neutral Space, 2-C Macrocosm, 3-A finite Living Universe)
 * - Multi-source DBFR corpus (Manga, Anime DBZ/DBS/GT/Daima, Daizenshuu, Jump Gold Selection 5)
 */
export function deriveDragonBallPwsTier(entry: {
  rank: number;
  sagaId: string;
  wikiSlug: string;
  name: string;
  formLabel: string;
  officialPowerNote?: string;
}): PwsTierCode {
  const slug = entry.wikiSlug.toLowerCase();
  const hay = `${slug} ${entry.name} ${entry.formLabel}`.toLowerCase();

  // ── 1. Civilians & Non-combatants (10-C -> 9-B) ──
  if (
    /\b(bee|pilaf|shu|mai|oolong|plume|puar|puerh|marron|bra|cargo|dende|monite|monaito|flake|oatmil|oatmeel|cheelai|cheely|lemo|kikono|berryblue|angol|sorbet|monaka|bulma|brief|vomi|tights|panzy|pansie|hybis|marba|dr-arinsu|arinsu|degesu|degasu|narrateur|annonceur|agent-de-police|sharpner|eraser|angela|maman-d-idasa|bongo|pasta|lunch|launch|upah)\b/.test(
      hay,
    )
  ) {
    if (/\b(bee|marron|cargo)\b/.test(slug)) return "10-C";
    return "10-B";
  }
  if (
    /\b(mr-satan|hercule|videl|chi-chi|chichi|gyumao|bora|nam|giran|pamputt|roi-chapa|murasaki)\b/.test(
      slug,
    )
  ) {
    if (/\b(gyumao|pamputt)\b/.test(slug)) return "9-A";
    if (/\b(bora|nam|giran)\b/.test(slug)) return "8-C";
    return "9-B";
  }

  // ── 2. Tier 1-C (6-D to 9-D Complex Multiverse): SDBH, DBGT Elite, Kid Buu, 28th TB, Zeno, Daishinkan, Angels, Beerus, Zamasu Infinite ──
  if (
    /\b(zeno|zen-o|super-shenron|zalama|rymus|daishinkan|grand-pretre|whis|vados|marcarita|cus|awamo|sour|campari|camparri|cognic|cognac|korn|mojito|martine|martinu|cacktail|bills|beerus|quitela)\b/.test(
      slug,
    )
  ) {
    return "1-C";
  }
  if (/zamasu.*infini|infinite zamasu|kid-buu|buu pur|boo pur/.test(hay)) return "1-C";
  if (entry.sagaId === "sdbh-xenoverse") {
    if (/\b(shallet)\b/.test(hay)) return "Low 1-C";
    if (/\b(giblet|gohan-black|c-21|android-21)\b/.test(hay)) return "2-C";
    return "1-C";
  }

  // ── 3. Tier Low 1-C (5-D): GoDs, Peak DBS (UI/UE/Beast/Broly/Gogeta/Jiren/Moro/Granola/Gas/Black Frieza) ──
  if (
    slug === "gin" ||
    /\b(champa|vermoudh|belmod|liquir|liquiir|iwan|heles|jerez|moscow|mosco|arak|arack|sidra|rhumush|rumsshi|geene|merus)\b/.test(
      slug,
    ) ||
    /dieu de la destruction/.test(hay)
  ) {
    return "Low 1-C";
  }
  if (
    /\b(black-freezer|black freezer|black frieza|gohan beast|ultra instinct|ultra ego|cell max|orange piccolo|granola|gas|moro|jiren|gogeta.*blue|vegetto.*blue|vegito.*blue|broly.*pleine puissance|broly.*full power|broly.*super saiyan)\b/.test(
      hay,
    ) &&
    ["black-frieza-super-hero", "granola", "broly-dbs", "moro", "tdp", "goku-black"].includes(
      entry.sagaId,
    )
  ) {
    return "Low 1-C";
  }

  // ── 4. Tier 2-C / Low 2-C: DBS, GT, Daima, Peak Majin Buu & Late DBZ Movies ──
  if (
    [
      "black-frieza-super-hero",
      "granola",
      "broly-dbs",
      "moro",
      "tdp",
      "goku-black",
      "champa",
      "resurrection-f",
      "battle-of-gods",
    ].includes(entry.sagaId)
  ) {
    return "2-C";
  }
  if (entry.sagaId === "dbgt") {
    if (
      /\b(goku|vegeta|gogeta|omega|li-shenron|syn-shenron|super-c-17|super-17|baby|majuub|uub|eis|suu|nova|rild|riildo|gohan|piccolo|c-17|trunks|goten|pan|ledgic|lood|luud|ryu|oceanus|nezi|sigma|u-shinron|chi-shinron|cell|freezer|buu)\b/.test(
        hay,
      ) &&
      !/jr/.test(hay)
    ) {
      return "1-C";
    }
    return "3-A";
  }
  if (entry.sagaId === "daima") {
    if (/\b(gomah|ssj4|ssj3|super saiyan 4|super saiyan 3)\b/.test(hay)) return "2-C";
    return "3-A";
  }
  if (entry.sagaId === "majin-buu" || entry.sagaId === "films-dbz") {
    if (
      /\b(buuhan|vegetto|vegito|gogeta|janemba|hirudegarn|hirudegan|hildegarn|buff-buu)\b/.test(hay)
    ) {
      return "2-C";
    }
    if (
      /\b(buutenks|buuccolo|super-buu|gotenks.*ssj3|gohan ultime|ultimate gohan|goku.*ssj3|mr-buu)\b/.test(
        hay,
      )
    ) {
      return "Low 2-C";
    }
    return "3-A";
  }

  // ── 5. Tier 3-A (Finite Living Universe · Anime DBZ Ep. 82 + Jump Gold Selection 5): Cell Saga & Namek Freezer 2nd Form+ ──
  if (entry.sagaId === "cell") {
    if (
      /\b(cell|gohan|goku|vegeta|trunks|piccolo|c-16|c-17|c-18|android-16|android-17|android-18|c-19|c-20|gero|king-cold|roi-cold|mecha-freezer|super saiyan|ssj|krilin|tenshinhan|yamcha)\b/.test(
        hay,
      )
    ) {
      return "3-A";
    }
    return "High 5-A";
  }
  if (entry.sagaId === "namek") {
    // Freezer 2nd Form (>= 1M BP) & above: finite Living Universe threat (3-A, Anime DBZ Ep. 82 & Jump Gold Selection 5)
    if (
      (/\b(freezer|frieza)\b/.test(hay) && !/1[eè]re forme|premi[eè]re forme|530/.test(hay)) ||
      /\b(super saiyan|ssj|kai[oō]ken|cuve de soin|3 000 000|piccolo|vegeta.*4[eè]me zenkai|zenkai final)\b/.test(
        hay,
      )
    ) {
      return "3-A";
    }
    // Freezer 1st form (530 000 BP): destroys Planet Vegeta -> Low 4-C (26.67 Quettatons)
    if (
      /\b(freezer|frieza)\b/.test(hay) ||
      /530\s*000|250\s*000|200\s*000/.test(entry.officialPowerNote ?? "")
    ) {
      return "Low 4-C";
    }
    if (/\b(guldo)\b/.test(hay)) return "5-B";
    if (/\b(apple)\b/.test(hay)) return "Low 5-B";
    return "High 5-A";
  }

  // ── 6. Tier High 5-A / 5-B / Low 5-B: Saiyan Saga ──
  if (entry.sagaId === "saiyan") {
    if (/roi-vegeta|oozaru|180\s*000|vegeta|kai[oō]ken/.test(hay)) return "High 5-A";
    if (/\b(goku|bardock)\b/.test(hay) && !/raditz/.test(hay)) return "5-B";
    return "Low 5-B";
  }

  // ── 7. Dragon Ball Classique (9-B -> 9-A -> 8-C -> High 8-C -> High 7-C -> 5-C -> Low 5-B) ──
  if (entry.sagaId === "db-classique") {
    if (
      /\b(23e|piccolo junior|ma junior|kami|dieu|tout-puissant|mr-popo|popo|annin|fourneau)\b/.test(
        hay,
      )
    )
      return "Low 5-B";
    if (
      /\b(piccolo daima|tambourine|drum|22e|tenshinhan|tortue-geniale|jackie chun|muten|karin|mutaito|yajirobe)\b/.test(
        hay,
      )
    ) {
      return "5-C";
    }
    if (/\b(tao-pai-pai|black|commandant|baba|akkuman|ackman|c-8|cymbal|shura)\b/.test(hay)) {
      return "High 7-C";
    }
    if (/\b(general-blue|21e|red ribbon|ruban rouge|boing|momie|robot-pirate)\b/.test(hay))
      return "High 8-C";
    return "9-B";
  }

  return "8-C";
}

/** Derives accurate Combat Speed rating from Dragon_Ball.txt & Dragon_Ball_(Toei).txt */
export function deriveDragonBallSpeed(
  tier: PwsTierCode,
  sagaId: string,
  hay: string,
): PwsSpeedTier {
  if (/zamasu.*infini/.test(hay)) return "Omniprésent";
  if (tier === "1-C" && sagaId === "sdbh-xenoverse") return "Incommensurable";
  if (
    tier === "1-C" ||
    tier === "Low 1-C" ||
    tier === "2-A" ||
    tier === "2-B" ||
    tier === "2-C" ||
    tier === "Low 2-C"
  ) {
    return "MFTL+";
  }
  if (tier === "High 3-A" || tier === "3-A" || tier === "3-B" || tier === "3-C") {
    return sagaId === "namek" || sagaId === "cell" ? "FTL+" : "MFTL+";
  }
  if (
    tier === "Low 4-C" ||
    tier === "4-C" ||
    tier === "High 4-C" ||
    tier === "4-B" ||
    tier === "4-A"
  ) {
    return "FTL";
  }
  if (tier === "High 5-A" || tier === "5-A" || tier === "5-B") return "Relativiste+";
  if (tier === "Low 5-B" || tier === "5-C") return "Relativiste";
  if (tier.includes("7") || tier.includes("6")) return "Hypersonique+";
  if (tier.includes("8")) return "Supersonique";
  if (tier.includes("9")) return "Subsonique+";
  return "Humain moyen";
}

const PWS_TIER_INDEX_MAP = new Map<PwsTierCode, number>(
  PWS_TIERING_SYSTEM.map((t, idx) => [t.code, idx]),
);

const PWS_SPEED_ORDER: readonly PwsSpeedTier[] = [
  "Omniprésent",
  "Incommensurable",
  "Infinie",
  "MFTL+",
  "MFTL",
  "FTL+",
  "FTL",
  "Relativiste+",
  "Relativiste",
  "Sub-Relativiste",
  "Massivement Hypersonique+",
  "Massivement Hypersonique",
  "Hypersonique+",
  "Hypersonique",
  "Supersonique+",
  "Supersonique",
  "Transsonique",
  "Subsonique+",
  "Subsonique",
  "Surhumain",
  "Athlétique",
  "Humain moyen",
  "Sous-humain",
  "Immobile",
];

const PWS_SPEED_INDEX_MAP = new Map<PwsSpeedTier, number>(
  PWS_SPEED_ORDER.map((s, idx) => [s, idx]),
);

/** Returns 0 (Tier 0 Boundless) down to 53 (Tier 11-C). Lower index = stronger tier. */
export function getPwsTierRankIndex(code?: PwsTierCode | string): number {
  const normalized = normalizePwsTierCode(code);
  if (!normalized) return PWS_TIERING_SYSTEM.length - 1;
  return PWS_TIER_INDEX_MAP.get(normalized) ?? PWS_TIERING_SYSTEM.length - 1;
}

/**
 * Returns the qualitative / dimensional hierarchy level of a tier:
 * - 0..2: Hypoverse (0-D..2-D)
 * - 3.0: Finite 3-D (10-C up to 3-A)
 * - 3.5: Infinite 3-D (High 3-A)
 * - 4.0..4.2: Finite count of 4-D space-time continuums (Low 2-C / 2-C / 2-B)
 * - 4.5: Infinite 4-D multiversal (2-A)
 * - 5.0+: Higher-dimensional (Low 1-C = 5-D, 1-C = 6-D, High 1-C = 7-D+, 1-B = 12-D+, 1-A/0 = Outer/Boundless)
 */
export function getPwsTierDimensionLevel(code?: PwsTierCode | string): number {
  const c = normalizePwsTierCode(code);
  if (!c) return 3.0;
  switch (c) {
    case "0":
      return 100;
    case "High 1-A":
      return 30;
    case "1-A":
      return 25;
    case "Low 1-A":
      return 20;
    case "High 1-B":
      return 15;
    case "1-B":
      return 12;
    case "High 1-C":
      return 8;
    case "1-C":
      return 6;
    case "Low 1-C":
      return 5;
    case "2-A":
      return 4.5;
    case "2-B":
      return 4.2;
    case "2-C":
      return 4.1;
    case "Low 2-C":
      return 4.0;
    case "High 3-A":
      return 3.5;
    case "11-A":
      return 2.0;
    case "11-B":
      return 1.0;
    case "11-C":
      return 0.0;
    default:
      return 3.0;
  }
}

export function getPwsSpeedRankIndex(speed?: PwsSpeedTier): number {
  if (!speed) return 15;
  return PWS_SPEED_INDEX_MAP.get(speed) ?? 15;
}

export interface PwsTierComparison {
  strongCode: PwsTierCode;
  weakCode: PwsTierCode;
  /** Positive if strongCode is strictly higher than weakCode */
  stepDiff: number;
  /** Positive if strongCode sits in a higher dimensional / infinite qualitative level */
  dimensionDiff: number;
  /** True when the gap is qualitatively infinite (e.g. 4-D Low 2-C vs 3-D 3-A, 5-D Low 1-C vs 4-D 2-C, High 3-A vs 3-A) */
  isInfiniteDimensionalGap: boolean;
  /** Human-readable French summary of the dimensional or tier chasm */
  chasmLabel: string | null;
}

export function comparePwsTiers(
  strongRaw?: PwsTierCode | string,
  weakRaw?: PwsTierCode | string,
): PwsTierComparison {
  const strongCode = normalizePwsTierCode(strongRaw) ?? "8-C";
  const weakCode = normalizePwsTierCode(weakRaw) ?? "8-C";
  const strongIdx = getPwsTierRankIndex(strongCode);
  const weakIdx = getPwsTierRankIndex(weakCode);
  const stepDiff = weakIdx - strongIdx;

  const strongDim = getPwsTierDimensionLevel(strongCode);
  const weakDim = getPwsTierDimensionLevel(weakCode);
  const dimensionDiff = Math.max(0, strongDim - weakDim);

  const isInfiniteDimensionalGap =
    Math.floor(strongDim) > Math.floor(weakDim) ||
    (strongDim >= 3.5 && weakDim < 3.5) ||
    (strongDim >= 4.5 && weakDim < 4.5);

  const strongDef = getPwsTierDefinition(strongCode);
  const weakDef = getPwsTierDefinition(weakCode);

  let chasmLabel: string | null = null;
  if (isInfiniteDimensionalGap) {
    const sDimLabel = strongDef.dimension ?? strongCode;
    const wDimLabel = weakDef.dimension ?? weakCode;
    chasmLabel = `Gouffre dimensionnel (${strongCode} ${sDimLabel} vs ${weakCode} ${wDimLabel})`;
  } else if (stepDiff >= 4) {
    chasmLabel = `Gouffre cosmologique (+${stepDiff} paliers de Tier : ${strongCode} vs ${weakCode})`;
  } else if (stepDiff >= 2) {
    chasmLabel = `Écart de Tier majeur (${strongCode} vs ${weakCode})`;
  }

  return {
    strongCode,
    weakCode,
    stepDiff,
    dimensionDiff,
    isInfiniteDimensionalGap,
    chasmLabel,
  };
}
