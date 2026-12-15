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
  badgeCls: string;
  accentHex: string;
}

export const PWS_TIERING_SYSTEM: readonly PwsTierDefinition[] = [
  // ── Tier 0: Boundless ──
  {
    code: "0",
    group: "tier-0",
    nameFr: "Absolu (Boundless)",
    nameEn: "Boundless",
    dimension: "Au-delà de toute hiérarchie",
    summary: "Entités totalement transcendantes à toute extension hiérarchique, indivisibles et indépassables.",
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
    summary: "Transcende le cadre qualitatif 1-A vers une méta-hiérarchie supérieure.",
    badgeCls: "border-amber-200/75 bg-amber-300/25 text-amber-100",
    accentHex: "#fde68a",
  },
  {
    code: "1-A",
    group: "tier-1",
    nameFr: "Outerverse",
    nameEn: "Outerverse level",
    dimension: "Supériorité qualitative",
    summary: "Supériorité purement qualitative dépassant toute composition matérielle ou dimensionnelle.",
    badgeCls: "border-amber-300/75 bg-amber-400/25 text-amber-100",
    accentHex: "#fcd34d",
  },
  {
    code: "Low 1-A",
    group: "tier-1",
    nameFr: "Bas Outerverse",
    nameEn: "Low Outerverse level",
    dimension: "Univers de Von Neumann",
    summary: "Englobe ou affecte la collection de tous les espaces dimensionnels possibles.",
    badgeCls: "border-amber-300/70 bg-amber-400/20 text-amber-200",
    accentHex: "#fbbf24",
  },
  {
    code: "High 1-B",
    group: "tier-1",
    nameFr: "Haut Hyperverse",
    nameEn: "High Hyperverse level",
    dimension: "∞-D",
    summary: "Affecte, crée ou détruit un espace à une infinité de dimensions.",
    badgeCls: "border-orange-300/70 bg-orange-400/20 text-orange-100",
    accentHex: "#fb923c",
  },
  {
    code: "1-B",
    group: "tier-1",
    nameFr: "Hyperverse",
    nameEn: "Hyperverse level",
    dimension: "12-D et + (fini)",
    summary: "Affecte des structures dimensionnelles supérieures de 12 dimensions ou plus (nombre fini).",
    badgeCls: "border-orange-400/70 bg-orange-500/20 text-orange-200",
    accentHex: "#f97316",
  },
  {
    code: "High 1-C",
    group: "tier-1",
    nameFr: "Haut Multivers Complexe",
    nameEn: "High Complex Multiverse level",
    dimension: "10-D à 11-D",
    summary: "Structures dimensionnelles de 10 à 11 dimensions (R^10 à R^11).",
    badgeCls: "border-rose-300/70 bg-rose-500/20 text-rose-100",
    accentHex: "#fb7185",
  },
  {
    code: "1-C",
    group: "tier-1",
    nameFr: "Multivers Complexe",
    nameEn: "Complex Multiverse level",
    dimension: "6-D à 9-D",
    summary: "Structures 6-D à 9-D — ex. Hypertimeline Dragon Ball (2 axes temporels, 12 Macrocosmes + Espace Neutre : Zen'ō, Zamasu Infini, Top SDBH/Xenoverse).",
    badgeCls: "border-amber-300/80 bg-gradient-to-r from-amber-500/30 to-rose-500/30 text-amber-100",
    accentHex: "#fbbf24",
  },
  {
    code: "Low 1-C",
    group: "tier-1",
    nameFr: "Bas Multivers Complexe",
    nameEn: "Low Complex Multiverse level",
    dimension: "5-D",
    summary: "Structures 5-D (R^5) — ex. Espace Neutre contenant et séparant les 12 Macrocosmes avec son propre axe temporel (Grand Prêtre, Anges, Super Shenron, Dieux / Top DBS).",
    badgeCls: "border-fuchsia-400/75 bg-fuchsia-500/25 text-fuchsia-100",
    accentHex: "#e879f9",
  },
  // ── Tier 2: Multiversal ──
  {
    code: "2-A",
    group: "tier-2",
    nameFr: "Multiversel+",
    nameEn: "Multiverse level+",
    dimension: "∞ univers 4-D",
    summary: "Crée, détruit ou affecte une infinité dénombrable de continuums espace-temps séparés (timelines infinies SDBH / Xenoverse).",
    badgeCls: "border-purple-400/70 bg-purple-500/25 text-purple-100",
    accentHex: "#c084fc",
  },
  {
    code: "2-B",
    group: "tier-2",
    nameFr: "Multiversel",
    nameEn: "Multiverse level",
    dimension: "1 001 à N univers 4-D",
    summary: "Affecte un grand multivers composé de 1 001 à un nombre fini arbitraire de continuums espace-temps.",
    badgeCls: "border-violet-400/70 bg-violet-500/25 text-violet-100",
    accentHex: "#a78bfa",
  },
  {
    code: "2-C",
    group: "tier-2",
    nameFr: "Bas Multiversel",
    nameEn: "Low Multiverse level",
    dimension: "2 à 1 000 univers 4-D",
    summary: "Affecte 2 à 1 000 continuums espace-temps séparés — ex. un Macrocosme Dragon Ball (Monde des Vivants + Autre Monde + Domaine Kaiōshin = 3 espaces-temps : Buuhan, Kid Buu, BoG, DBS, GT, Daima).",
    badgeCls: "border-cyan-400/70 bg-cyan-500/25 text-cyan-100",
    accentHex: "#22d3ee",
  },
  {
    code: "Low 2-C",
    group: "tier-2",
    nameFr: "Universel+",
    nameEn: "Universe level+",
    dimension: "4-D (1 espace-temps)",
    summary: "Affecte, crée ou détruit un continuum espace-temps 4-D complet de taille universelle.",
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
    summary: "Énergie 3-D infinie (ou destruction d'un espace 3-D infini sans dimension temporelle supérieure).",
    badgeCls: "border-indigo-400/70 bg-indigo-500/25 text-indigo-100",
    accentHex: "#818cf8",
  },
  {
    code: "3-A",
    group: "tier-3",
    nameFr: "Universel (Univers fini)",
    nameEn: "Universe level",
    dimension: "3-D fini (Univers observable)",
    energyRange: "≥ 2,825 × 10⁹² J",
    summary: "Détruit ou affecte l'ensemble des corps célestes d'un univers 3-D fini — ex. Univers Mortel Dragon Ball (Freezer 2ème Forme → 100 % & Saga Cell via Anime DBZ Ep. 82 + Jump Gold Selection 5).",
    badgeCls: "border-emerald-400/70 bg-emerald-500/25 text-emerald-100",
    accentHex: "#34d399",
  },
  {
    code: "3-B",
    group: "tier-3",
    nameFr: "Multi-Galactique",
    nameEn: "Multi-Galaxy level",
    energyRange: "8,59 × 10⁶⁸ à 2,825 × 10⁹² J",
    summary: "Détruit plusieurs galaxies en incluant l'espace intergalactique qui les sépare.",
    badgeCls: "border-teal-400/65 bg-teal-500/20 text-teal-100",
    accentHex: "#2dd4bf",
  },
  {
    code: "3-C",
    group: "tier-3",
    nameFr: "Galactique",
    nameEn: "Galaxy level",
    energyRange: "1,05 × 10⁶⁶ à 8,59 × 10⁶⁸ J",
    summary: "Crée ou détruit une galaxie complète en tenant compte des distances interstellaires.",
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
    summary: "Détruit plusieurs systèmes solaires (taille du Royaume des Démons 2e/3e Monde dans Daima).",
    badgeCls: "border-lime-400/60 bg-lime-500/20 text-lime-100",
    accentHex: "#a3e635",
  },
  {
    code: "4-B",
    group: "tier-4",
    nameFr: "Système Solaire",
    nameEn: "Solar System level",
    energyRange: "2,28 × 10⁴⁵ à 2,01 × 10⁵⁷ J",
    summary: "Crée ou détruit un système solaire complet (ex. Super Perfect Cell dans le manga T.35 Ch. 415).",
    badgeCls: "border-lime-400/55 bg-lime-500/15 text-lime-200",
    accentHex: "#84cc16",
  },
  {
    code: "High 4-C",
    group: "tier-4",
    nameFr: "Grande Étoile",
    nameEn: "Large Star level",
    energyRange: "7,6 × 10⁴² à 2,28 × 10⁴⁵ J",
    summary: "Détruit une grande étoile.",
    badgeCls: "border-yellow-400/55 bg-yellow-500/15 text-yellow-200",
    accentHex: "#eab308",
  },
  {
    code: "4-C",
    group: "tier-4",
    nameFr: "Étoile",
    nameEn: "Star level",
    energyRange: "5,69 × 10⁴¹ à 7,6 × 10⁴² J",
    summary: "Crée ou détruit une étoile de type solaire.",
    badgeCls: "border-yellow-400/50 bg-yellow-500/15 text-yellow-200",
    accentHex: "#facc15",
  },
  {
    code: "Low 4-C",
    group: "tier-4",
    nameFr: "Petite Étoile",
    nameEn: "Small Star level",
    energyRange: "1,36 × 10⁴⁰ à 5,69 × 10⁴¹ J",
    summary: "Détruit une petite étoile (ex. Freezer 1ère Forme détruisant la Planète Vegeta à gravité ×10 · 26,6 Quettatons).",
    badgeCls: "border-amber-400/55 bg-amber-500/15 text-amber-200",
    accentHex: "#f59e0b",
  },
  // ── Tier 5: Substellar ──
  {
    code: "High 5-A",
    group: "tier-5",
    nameFr: "Naine Brune",
    nameEn: "Brown Dwarf level",
    energyRange: "1,02 × 10³⁸ à 1,36 × 10⁴⁰ J",
    summary: "Détruit une naine brune (ex. Planète Mega / Giga dans Daima, ou exploit multi-planètes du Roi Vegeta).",
    badgeCls: "border-orange-400/60 bg-orange-500/20 text-orange-100",
    accentHex: "#fb923c",
  },
  {
    code: "5-A",
    group: "tier-5",
    nameFr: "Grande Planète",
    nameEn: "Large Planet level",
    energyRange: "1,13 × 10³⁴ à 1,02 × 10³⁸ J",
    summary: "Détruit une géante gazeuse ou de glace (Uranus, Neptune, Jupiter).",
    badgeCls: "border-orange-400/55 bg-orange-500/15 text-orange-200",
    accentHex: "#f97316",
  },
  {
    code: "5-B",
    group: "tier-5",
    nameFr: "Planétaire",
    nameEn: "Planet level",
    energyRange: "2,49 × 10³² à 1,13 × 10³⁴ J",
    summary: "Détruit une planète entière (ex. Vegeta 18 000 BP Canon Garric, Goku Kaiōken ×3/×4, Commando Ginyu).",
    badgeCls: "border-orange-500/55 bg-orange-500/15 text-orange-200",
    accentHex: "#ea580c",
  },
  {
    code: "Low 5-B",
    group: "tier-5",
    nameFr: "Petite Planète",
    nameEn: "Small Planet level",
    energyRange: "1,81 × 10³⁰ à 2,49 × 10³² J",
    summary: "Détruit une petite planète (ex. Raditz, Nappa, Goku/Piccolo 23e TB & début Saiyan).",
    badgeCls: "border-amber-500/50 bg-amber-500/15 text-amber-200",
    accentHex: "#d97706",
  },
  {
    code: "5-C",
    group: "tier-5",
    nameFr: "Lunaire",
    nameEn: "Moon level",
    energyRange: "1,24 × 10²⁹ à 1,81 × 10³⁰ J",
    summary: "Détruit la Lune (ex. Kamehameha Max de Tortue Géniale 21e TB, Piccolo Daimaō, Piccolo début DBZ).",
    badgeCls: "border-yellow-500/50 bg-yellow-500/15 text-yellow-200",
    accentHex: "#ca8a04",
  },
  // ── Tier 6: Tectonic ──
  {
    code: "High 6-A",
    group: "tier-6",
    nameFr: "Multi-Continental",
    nameEn: "Multi-Continent level",
    summary: "Détruit plusieurs continents.",
    badgeCls: "border-sky-400/50 bg-sky-500/15 text-sky-200",
    accentHex: "#38bdf8",
  },
  {
    code: "6-A",
    group: "tier-6",
    nameFr: "Continental",
    nameEn: "Continent level",
    summary: "Détruit un continent.",
    badgeCls: "border-sky-400/50 bg-sky-500/15 text-sky-200",
    accentHex: "#0ea5e9",
  },
  {
    code: "High 6-B",
    group: "tier-6",
    nameFr: "Grand Pays",
    nameEn: "Large Country level",
    summary: "Détruit un grand pays.",
    badgeCls: "border-sky-400/45 bg-sky-500/15 text-sky-200",
    accentHex: "#0284c7",
  },
  {
    code: "6-B",
    group: "tier-6",
    nameFr: "Pays",
    nameEn: "Country level",
    summary: "Détruit un pays.",
    badgeCls: "border-sky-400/45 bg-sky-500/15 text-sky-200",
    accentHex: "#0284c7",
  },
  {
    code: "Low 6-B",
    group: "tier-6",
    nameFr: "Petit Pays",
    nameEn: "Small Country level",
    summary: "Détruit un petit pays.",
    badgeCls: "border-sky-400/45 bg-sky-500/15 text-sky-200",
    accentHex: "#0284c7",
  },
  {
    code: "High 6-C",
    group: "tier-6",
    nameFr: "Grande Île",
    nameEn: "Large Island level",
    summary: "Détruit une grande île.",
    badgeCls: "border-sky-400/45 bg-sky-500/15 text-sky-200",
    accentHex: "#0369a1",
  },
  {
    code: "6-C",
    group: "tier-6",
    nameFr: "Île",
    nameEn: "Island level",
    summary: "Détruit une île.",
    badgeCls: "border-sky-400/45 bg-sky-500/15 text-sky-200",
    accentHex: "#0369a1",
  },
  // ── Tier 7: Nuclear ──
  {
    code: "High 7-A",
    group: "tier-7",
    nameFr: "Grande Montagne",
    nameEn: "Large Mountain level",
    summary: "Détruit une grande montagne (1 à 4,3 Gigatonnes).",
    badgeCls: "border-blue-400/50 bg-blue-500/15 text-blue-200",
    accentHex: "#60a5fa",
  },
  {
    code: "7-A",
    group: "tier-7",
    nameFr: "Montagne",
    nameEn: "Mountain level",
    summary: "Détruit une montagne (100 Mégatonnes à 1 Gigatonne).",
    badgeCls: "border-blue-400/50 bg-blue-500/15 text-blue-200",
    accentHex: "#3b82f6",
  },
  {
    code: "7-B",
    group: "tier-7",
    nameFr: "Ville",
    nameEn: "City level",
    summary: "Détruit une ville (6,3 à 100 Mégatonnes).",
    badgeCls: "border-blue-400/45 bg-blue-500/15 text-blue-200",
    accentHex: "#2563eb",
  },
  {
    code: "Low 7-B",
    group: "tier-7",
    nameFr: "Petite Ville",
    nameEn: "Small City level",
    summary: "Détruit une petite ville (1 à 6,3 Mégatonnes).",
    badgeCls: "border-blue-400/45 bg-blue-500/15 text-blue-200",
    accentHex: "#2563eb",
  },
  {
    code: "High 7-C",
    group: "tier-7",
    nameFr: "Grand Bourg",
    nameEn: "Large Town level",
    summary: "Détruit un grand bourg (ex. Battle Jacket du Commandant Black : 408 kt).",
    badgeCls: "border-blue-400/45 bg-blue-500/15 text-blue-200",
    accentHex: "#1d4ed8",
  },
  {
    code: "7-C",
    group: "tier-7",
    nameFr: "Bourg",
    nameEn: "Town level",
    summary: "Détruit un bourg (5,8 à 100 kilotonnes).",
    badgeCls: "border-blue-400/45 bg-blue-500/15 text-blue-200",
    accentHex: "#1d4ed8",
  },
  {
    code: "Low 7-C",
    group: "tier-7",
    nameFr: "Petit Bourg",
    nameEn: "Small Town level",
    summary: "Détruit un petit bourg (1 à 5,8 kilotonnes).",
    badgeCls: "border-blue-400/45 bg-blue-500/15 text-blue-200",
    accentHex: "#1d4ed8",
  },
  // ── Tier 8: Urban ──
  {
    code: "8-A",
    group: "tier-8",
    nameFr: "Multi-Pâtés de Maisons",
    nameEn: "Multi-City Block level",
    summary: "Détruit plusieurs pâtés de maisons (100 t à 1 kt).",
    badgeCls: "border-slate-300/45 bg-slate-500/20 text-slate-200",
    accentHex: "#94a3b8",
  },
  {
    code: "8-B",
    group: "tier-8",
    nameFr: "Pâté de Maisons",
    nameEn: "City Block level",
    summary: "Détruit un pâté de maisons (11 à 100 t — ex. créatures Megath).",
    badgeCls: "border-slate-300/45 bg-slate-500/20 text-slate-200",
    accentHex: "#94a3b8",
  },
  {
    code: "High 8-C",
    group: "tier-8",
    nameFr: "Grand Bâtiment",
    nameEn: "Large Building level",
    summary: "Détruit un grand bâtiment / gratte-ciel (2 à 11 t — ex. Général Blue, Tao Pai Pai).",
    badgeCls: "border-slate-300/45 bg-slate-500/20 text-slate-200",
    accentHex: "#94a3b8",
  },
  {
    code: "8-C",
    group: "tier-8",
    nameFr: "Bâtiment",
    nameEn: "Building level",
    summary: "Détruit un bâtiment moyen (0,25 à 2 t — ex. Goku début DB, Tao Pai Pai pilier).",
    badgeCls: "border-slate-300/45 bg-slate-500/20 text-slate-200",
    accentHex: "#94a3b8",
  },
  // ── Tier 9: Superhuman ──
  {
    code: "9-A",
    group: "tier-9",
    nameFr: "Petit Bâtiment",
    nameEn: "Small Building level",
    summary: "Détruit une maison ou petite structure (0,005 à 0,25 t).",
    badgeCls: "border-zinc-400/45 bg-zinc-500/20 text-zinc-200",
    accentHex: "#a1a1aa",
  },
  {
    code: "9-B",
    group: "tier-9",
    nameFr: "Mur",
    nameEn: "Wall level",
    summary: "Brise pierre, acier ou mur solide (ex. Mr. Satan, Goku chap. 1, Videl).",
    badgeCls: "border-zinc-400/45 bg-zinc-500/20 text-zinc-200",
    accentHex: "#a1a1aa",
  },
  {
    code: "9-C",
    group: "tier-9",
    nameFr: "Rue (Surhumain seuil)",
    nameEn: "Street level",
    summary: "Seuil olympique / artiste martial rigoureusement entraîné.",
    badgeCls: "border-zinc-400/45 bg-zinc-500/20 text-zinc-200",
    accentHex: "#a1a1aa",
  },
  // ── Tier 10: Human ──
  {
    code: "10-A",
    group: "tier-10",
    nameFr: "Athlète",
    nameEn: "Athlete level",
    summary: "Humain athlétique ou combattant entraîné ordinaire.",
    badgeCls: "border-stone-400/40 bg-stone-500/20 text-stone-300",
    accentHex: "#a8a29e",
  },
  {
    code: "10-B",
    group: "tier-10",
    nameFr: "Humain moyen",
    nameEn: "Human level",
    summary: "Humain adulte ou adolescent ordinaire (ex. Bulma, civils, Lemo, Cheelai).",
    badgeCls: "border-stone-400/40 bg-stone-500/20 text-stone-300",
    accentHex: "#a8a29e",
  },
  {
    code: "10-C",
    group: "tier-10",
    nameFr: "Sous-humain",
    nameEn: "Below Average Human level",
    summary: "Jeunes enfants, animaux domestiques ou êtres sous la moyenne humaine (ex. Bee, Pilaf sans robot).",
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
    summary: "Constructions 2-D infiniment inférieures à la réalité 3-D.",
    badgeCls: "border-neutral-500/40 bg-neutral-700/25 text-neutral-300",
    accentHex: "#737373",
  },
  {
    code: "11-B",
    group: "tier-11",
    nameFr: "Hypoverse (1-D)",
    nameEn: "Hypoverse level",
    dimension: "1-D",
    summary: "Constructions 1-D infiniment inférieures.",
    badgeCls: "border-neutral-500/40 bg-neutral-700/25 text-neutral-300",
    accentHex: "#737373",
  },
  {
    code: "11-C",
    group: "tier-11",
    nameFr: "Bas Hypoverse (0-D)",
    nameEn: "Low Hypoverse level",
    dimension: "0-D",
    summary: "Constructions 0-D qualitativement inférieures à la réalité conventionnelle.",
    badgeCls: "border-neutral-500/40 bg-neutral-700/25 text-neutral-300",
    accentHex: "#737373",
  },
];

export const PWS_TIER_MAP = new Map<PwsTierCode, PwsTierDefinition>(
  PWS_TIERING_SYSTEM.map((t) => [t.code, t]),
);

export const VALID_PWS_TIER_CODES = new Set<PwsTierCode>(
  PWS_TIERING_SYSTEM.map((t) => t.code),
);

/** Major Tier Groups used for the visual Tier List & concise Tier filter */
export interface PwsTierGroupMeta {
  id: PwsMajorTierGroup;
  shortLabel: string;
  label: string;
  accentHex: string;
  badgeCls: string;
}

export const PWS_MAJOR_TIER_GROUPS: readonly PwsTierGroupMeta[] = [
  { id: "tier-0", shortLabel: "Tier 0", label: "Tier 0 · Absolu (Boundless)", accentHex: "#fef08a", badgeCls: "border-yellow-200/70 bg-yellow-300/20 text-yellow-100" },
  { id: "tier-1", shortLabel: "Tier 1", label: "Tier 1 · Multivers Complexe (Low 1-C → 1-C)", accentHex: "#fbbf24", badgeCls: "border-amber-300/70 bg-amber-400/20 text-amber-100" },
  { id: "tier-2", shortLabel: "Tier 2", label: "Tier 2 · Multiversel / Macrocosme (Low 2-C → 2-A)", accentHex: "#22d3ee", badgeCls: "border-cyan-400/70 bg-cyan-500/20 text-cyan-100" },
  { id: "tier-3", shortLabel: "Tier 3", label: "Tier 3 · Cosmique / Univers fini (3-C → High 3-A)", accentHex: "#34d399", badgeCls: "border-emerald-400/70 bg-emerald-500/20 text-emerald-100" },
  { id: "tier-4", shortLabel: "Tier 4", label: "Tier 4 · Stellaire / Solaire (Low 4-C → 4-A)", accentHex: "#a3e635", badgeCls: "border-lime-400/60 bg-lime-500/20 text-lime-100" },
  { id: "tier-5", shortLabel: "Tier 5", label: "Tier 5 · Planétaire / Lunaire (5-C → High 5-A)", accentHex: "#fb923c", badgeCls: "border-orange-400/60 bg-orange-500/20 text-orange-100" },
  { id: "tier-6", shortLabel: "Tier 6", label: "Tier 6 · Tectonique (6-C → High 6-A)", accentHex: "#38bdf8", badgeCls: "border-sky-400/55 bg-sky-500/15 text-sky-200" },
  { id: "tier-7", shortLabel: "Tier 7", label: "Tier 7 · Nucléaire / Montagne (Low 7-C → High 7-A)", accentHex: "#60a5fa", badgeCls: "border-blue-400/55 bg-blue-500/15 text-blue-200" },
  { id: "tier-8", shortLabel: "Tier 8", label: "Tier 8 · Urbain / Bâtiment (8-C → 8-A)", accentHex: "#94a3b8", badgeCls: "border-slate-400/50 bg-slate-500/20 text-slate-200" },
  { id: "tier-9", shortLabel: "Tier 9", label: "Tier 9 · Surhumain / Mur (9-C → 9-A)", accentHex: "#a1a1aa", badgeCls: "border-zinc-400/50 bg-zinc-500/20 text-zinc-200" },
  { id: "tier-10", shortLabel: "Tier 10", label: "Tier 10 · Humain (10-C → 10-A)", accentHex: "#a8a29e", badgeCls: "border-stone-400/45 bg-stone-500/20 text-stone-300" },
  { id: "tier-11", shortLabel: "Tier 11", label: "Tier 11 · Infinitésimal (11-C → 11-A)", accentHex: "#737373", badgeCls: "border-neutral-500/45 bg-neutral-600/20 text-neutral-300" },
];

export const PWS_SPEED_TIERS: readonly { tier: PwsSpeedTier; range: string; note: string }[] = [
  { tier: "Omniprésent", range: "Partout simultanément", note: "État d'existence (ex. Zamasu Infini dans la timeline)" },
  { tier: "Incommensurable", range: "Au-delà du temps linéaire", note: "Mouvement dépassant le temps linéaire (Top SDBH / Xenoverse)" },
  { tier: "Infinie", range: "Distance infinie en temps fini", note: "Traversée instantanée d'un espace infini (ex. Autre Monde Toei)" },
  { tier: "MFTL+", range: "> 1 000 c", note: "Massivement plus rapide que la lumière (DBZ fin / DBS / GT / Anges)" },
  { tier: "FTL+", range: "10 à 100 c", note: "Plus de 10 fois la vitesse de la lumière (Namek / Cell)" },
  { tier: "FTL", range: "1 à 10 c", note: "Supérieur à la vitesse de la lumière" },
  { tier: "Relativiste+", range: "0,5 c à 1 c", note: "Rayon lunaire de Piccolo début DBZ (0,54 c)" },
  { tier: "Relativiste", range: "0,1 c à 0,5 c", note: "Kamehameha lunaire de Tortue Géniale (0,10 c)" },
  { tier: "Massivement Hypersonique+", range: "Mach 1 000 à 8 810", note: "Combattants DBZ intermédiaires / Gotenks" },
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
 * Derives an accurate PWS Tier (11-C to 1-C) for any Dragon Ball entry using:
 * - Dragon Ball Cosmology (6-D Hypertimeline, 5-D Neutral Space, 2-C Macrocosm, 3-A finite Living Universe)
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
  if (/\b(bee|pilaf|shu|mai|oolong|plume|puar|puerh|marron|bra|cargo|dende|monite|monaito|flake|oatmil|oatmeel|cheelai|cheely|lemo|kikono|berryblue|angol|sorbet|monaka|bulma|brief|vomi|tights|panzy|pansie|hybis|marba|dr-arinsu|arinsu|degesu|degasu|narrateur|annonceur|agent-de-police|sharpner|eraser|angela|maman-d-idasa|bongo|pasta|lunch|launch|upah)\b/.test(hay)) {
    if (/\b(bee|marron|cargo)\b/.test(slug)) return "10-C";
    return "10-B";
  }
  if (/\b(mr-satan|hercule|videl|chi-chi|chichi|gyumao|bora|nam|giran|pamputt|roi-chapa|murasaki)\b/.test(slug)) {
    if (/\b(videl|chi-chi|chichi)\b/.test(slug)) return "9-A";
    return "9-B";
  }

  // ── 2. Tier 1-C (6-D Complex Multiverse): Zen'ō, Infinite Zamasu, Top SDBH/Xenoverse ──
  if (/\b(zeno|zen-o|super-shenron|zalama)\b/.test(slug)) return "1-C";
  if (/zamasu.*infini|infinite zamasu/.test(hay)) return "1-C";
  if (entry.sagaId === "sdbh-xenoverse") {
    if (/\b(cc-goku|capsule corp|xeno|mechikabura|fu|hearts|cumber|demigra|crimson-masked|kaio-shin-du-temps|gogeta|vegetto|vegito|limit breaker|universel|arbre univers|fortnite)\b/.test(hay)) {
      return "1-C";
    }
    return "2-A";
  }

  // ── 3. Tier Low 1-C (5-D): Grand Priest, 12 Angels, Gods of Destruction, Peak DBS (Black Frieza, UI/UE/Beast/Broly/Jiren/Moro/Granola/Gas) ──
  if (/\b(daishinkan|grand-pretre|rymus|whis|vados|marcarita|cus|awamo|sour|campari|camparri|cognic|cognac|korn|mojito|martine|martinu|cacktail|merus)\b/.test(slug)) {
    return "Low 1-C";
  }
  if (
    slug === "gin" ||
    /\b(bills|beerus|champa|vermoudh|belmod|quitela|liquir|liquiir|iwan|heles|moscow|mosco|arak|arack|sidra|rhumush|rumsshi|geene)\b/.test(slug) ||
    /dieu de la destruction/.test(hay)
  ) {
    return "Low 1-C";
  }
  if (
    /\b(black-freezer|black freezer|black frieza|gohan beast|ultra instinct|ultra ego|cell max|orange piccolo|granola|gas|moro|jiren|gogeta.*blue|vegetto.*blue|vegito.*blue|broly.*pleine puissance|broly.*full power)\b/.test(hay) &&
    ["black-frieza-super-hero", "granola", "broly-dbs", "moro", "tdp", "goku-black"].includes(entry.sagaId)
  ) {
    return "Low 1-C";
  }

  // ── 4. Tier 2-C (Low Multiverse · Macrocosm 3-6 Universes): DBS, GT, Daima, Peak Majin Buu & Late DBZ Movies ──
  if (
    ["black-frieza-super-hero", "granola", "broly-dbs", "moro", "tdp", "goku-black", "champa", "resurrection-f", "battle-of-gods"].includes(
      entry.sagaId,
    )
  ) {
    return "2-C";
  }
  if (entry.sagaId === "dbgt") {
    if (/\b(goku|vegeta|gogeta|omega|li-shenron|syn-shenron|super-c-17|super-17|baby|majuub|uub|eis|suu|nova|rild|riildo|gohan|trunks|goten)\b/.test(hay)) {
      return "2-C";
    }
    return "3-A";
  }
  if (entry.sagaId === "daima") {
    if (/\b(gomah|goku|vegeta|tamagami|majin-kuu|majin-koo|majin-doo|piccolo|glorio)\b/.test(hay)) {
      return "2-C";
    }
    return "4-A";
  }
  if (entry.sagaId === "majin-buu" || entry.sagaId === "films-dbz") {
    if (
      /\b(kid-buu|buu pur|boo pur|buuhan|buutenks|buuccolo|super-buu|gros-buu|fat-buu|majin-buu|vegetto|vegito|gogeta|gotenks|gohan ultime|ultimate gohan|goku.*ssj3|ssj3|janemba|hirudegarn|hirudegan|hildegarn|paikuhan|pikkon)\b/.test(
        hay,
      )
    ) {
      return "2-C";
    }
    if (/\b(ssj2|super saiyan 2|majin vegeta|dabra|dabura|kaio-shin|kibito|broly|bojack|boujack|hatchiyack)\b/.test(hay)) {
      return "High 3-A";
    }
    return "3-A";
  }

  // ── 5. Tier 3-A (Finite Living Universe · Anime DBZ Ep. 82 + Jump Gold Selection 5): Cell Saga & Namek Freezer 2nd Form+ ──
  if (entry.sagaId === "cell") {
    if (/\b(cell|gohan|goku|vegeta|trunks|piccolo|c-16|c-17|c-18|android-16|android-17|android-18|c-19|c-20|gero|king-cold|roi-cold|mecha-freezer|super saiyan|ssj)\b/.test(hay)) {
      return "3-A";
    }
    return "4-C";
  }
  if (entry.sagaId === "namek") {
    // Freezer 2nd Form (>= 1M BP) & above: finite Living Universe threat (Anime DBZ Ep. 82 & Jump Gold Selection 5)
    if (
      (/\b(freezer|frieza)\b/.test(hay) && !/1[eè]re forme|premi[eè]re forme|530/.test(hay)) ||
      /\b(super saiyan|ssj|kai[oō]ken|cuve de soin|3 000 000|piccolo|vegeta.*4[eè]me zenkai|zenkai final)\b/.test(hay)
    ) {
      return "3-A";
    }
    // Freezer 1st form (530 000 BP): destroys Planet Vegeta -> Low 4-C (26.6 Quettatons)
    if (/\b(freezer|frieza)\b/.test(hay) || /530\s*000/.test(entry.officialPowerNote ?? "")) {
      return "Low 4-C";
    }
    // Ginyu Force, Nail, Zenkai Vegeta, Zabon, Dodoria
    if (/\b(ginyu|ginue|recoome|burter|jeice|nail|zabon|zarbon|dodoria|vegeta|goku|gohan|krilin)\b/.test(hay)) {
      return "5-A";
    }
    return "5-B";
  }

  // ── 6. Tier 5-B / High 5-A / 5-C: Saiyan Saga ──
  if (entry.sagaId === "saiyan") {
    if (/roi-vegeta|oozaru|180\s*000/.test(hay)) return "High 5-A";
    if (/\b(vegeta|goku|bardock|kaio-du-nord)\b/.test(hay)) return "5-B";
    if (/\b(nappa|piccolo|gohan|raditz|tenshinhan|krilin|yamcha|saibai|saibaman|chaozu)\b/.test(hay)) return "Low 5-B";
    return "5-C";
  }

  // ── 7. Dragon Ball Classique (9-B -> 8-C -> High 7-C -> 5-C -> Low 5-B) ──
  if (entry.sagaId === "db-classique") {
    if (/\b(23e|piccolo junior|ma junior|kami|dieu|tout-puissant|mr-popo|popo)\b/.test(hay)) return "Low 5-B";
    if (/\b(piccolo daima|tambourine|drum|cymbal|22e|tenshinhan|tortue-geniale|jackie chun|muten|karin|mutaito|yajirobe)\b/.test(hay)) {
      return "5-C";
    }
    if (/\b(tao-pai-pai|general-blue|black|commandant|red ribbon|ruban rouge|baba|akkuman|ackman|c-8)\b/.test(hay)) {
      return "High 7-C";
    }
    if (/\b(21e|goku|krilin|yamcha)\b/.test(hay)) return "8-C";
    return "9-B";
  }

  return "8-C";
}

/** Derives accurate Combat Speed rating from Dragon_Ball.txt & Dragon_Ball_(Toei).txt */
export function deriveDragonBallSpeed(tier: PwsTierCode, sagaId: string, hay: string): PwsSpeedTier {
  if (tier === "1-C" && (sagaId === "sdbh-xenoverse" || /zeno|zen-o/.test(hay))) {
    return sagaId === "sdbh-xenoverse" ? "Incommensurable" : "MFTL+";
  }
  if (/zamasu.*infini/.test(hay)) return "Omniprésent";
  if (tier === "Low 1-C" || tier === "2-A" || tier === "2-B" || tier === "2-C" || tier === "Low 2-C") {
    return "MFTL+";
  }
  if (tier === "High 3-A" || tier === "3-A" || tier === "3-B" || tier === "3-C") {
    return sagaId === "majin-buu" || sagaId === "films-dbz" ? "MFTL+" : "FTL+";
  }
  if (tier === "Low 4-C" || tier === "4-C" || tier === "High 4-C" || tier === "4-B" || tier === "4-A") {
    return "FTL";
  }
  if (tier === "High 5-A" || tier === "5-A" || tier === "5-B") return "Relativiste+";
  if (tier === "Low 5-B" || tier === "5-C") return "Relativiste";
  if (tier.includes("7") || tier.includes("6")) return "Hypersonique+";
  if (tier.includes("8")) return "Supersonique";
  if (tier.includes("9")) return "Subsonique+";
  return "Humain moyen";
}
