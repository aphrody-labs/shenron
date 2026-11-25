// SPDX-License-Identifier: Apache-2.0
/**
 * Enriched chronological data & parallel timeline branches based on
 * Dragon Ball Chōzenshū 4 (pp. 7-27, 32) and Daizenshuu 7 (pp. 16-33).
 */
import type { TimelineEvent, TimelineAtlas } from "@aphrody/shenron-api/contract";
import type { TimelineItem } from "@aphrody/shenron-config/chronology";

export type SeriesKey = "origins" | "DB" | "DBZ" | "Daima" | "DBS" | "EndOfZ" | "GT";

export type CanonTier = "canon_absolu" | "canon_supervise" | "extension" | "non_canon";

export interface SeriesStyle {
  key: SeriesKey;
  color: string;
  badgeClass: string;
  borderClass: string;
  dotClass: string;
  glowColor: string;
}

export const SERIES_ORDER: SeriesKey[] = ["origins", "DB", "DBZ", "Daima", "DBS", "EndOfZ", "GT"];

export const SERIES_STYLES: Record<SeriesKey, SeriesStyle> = {
  origins: {
    key: "origins",
    color: "#a855f7",
    badgeClass: "bg-purple-500/20 text-purple-300 border-purple-500/40",
    borderClass: "border-purple-500/35 hover:border-purple-400/70",
    dotClass: "bg-purple-500 border-purple-300",
    glowColor: "rgba(168,85,247,0.65)",
  },
  DB: {
    key: "DB",
    color: "#f59e0b",
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    borderClass: "border-amber-500/35 hover:border-amber-400/70",
    dotClass: "bg-amber-500 border-amber-200",
    glowColor: "rgba(245,158,11,0.65)",
  },
  DBZ: {
    key: "DBZ",
    color: "#f97316",
    badgeClass: "bg-orange-500/20 text-orange-300 border-orange-500/40",
    borderClass: "border-orange-500/35 hover:border-orange-400/70",
    dotClass: "bg-orange-500 border-orange-200",
    glowColor: "rgba(249,115,22,0.7)",
  },
  Daima: {
    key: "Daima",
    color: "#10b981",
    badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
    borderClass: "border-emerald-500/35 hover:border-emerald-400/70",
    dotClass: "bg-emerald-500 border-emerald-200",
    glowColor: "rgba(16,185,129,0.65)",
  },
  DBS: {
    key: "DBS",
    color: "#06b6d4",
    badgeClass: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40",
    borderClass: "border-cyan-500/35 hover:border-cyan-400/70",
    dotClass: "bg-cyan-500 border-cyan-200",
    glowColor: "rgba(6,182,212,0.65)",
  },
  EndOfZ: {
    key: "EndOfZ",
    color: "#eab308",
    badgeClass: "bg-yellow-500/20 text-yellow-200 border-yellow-500/40",
    borderClass: "border-yellow-500/35 hover:border-yellow-400/70",
    dotClass: "bg-yellow-400 border-yellow-100",
    glowColor: "rgba(234,179,8,0.65)",
  },
  GT: {
    key: "GT",
    color: "#ec4899",
    badgeClass: "bg-pink-500/20 text-pink-300 border-pink-500/40",
    borderClass: "border-pink-500/35 hover:border-pink-400/70",
    dotClass: "bg-pink-500 border-pink-200",
    glowColor: "rgba(236,72,153,0.65)",
  },
};

export interface EpisodeHint {
  series: string;
  from: number;
  to: number;
}

export interface CharacterAgeEntry {
  name: string;
  age: string;
}

export interface TimelineQuote {
  text: string;
  speaker?: string;
  source: string;
}

export interface EnrichedTimelineEvent extends TimelineEvent {
  seriesKey: SeriesKey;
  canonTier: CanonTier;
  /** Official month precision note when Chōzenshū 4 / Daizenshuu 7 indicates approximate or range. */
  dateNote?: string;
  sagaSlugs: string[];
  arcSlugs: string[];
  episodeRanges: EpisodeHint[];
  movieSlugs: string[];
  mangaRef?: string;
  branchIds: string[];
  characterAges: CharacterAgeEntry[];
  quotes: TimelineQuote[];
  /** Resolved dynamically from atlas & mediaItems */
  resolvedSagas: TimelineAtlas["sagas"];
  resolvedArcs: TimelineAtlas["arcs"];
  resolvedMedia: TimelineItem[];
}

export interface ParallelTimelineBranch {
  id: string;
  group: "cyborgs" | "dbs_future" | "spin_off" | "games";
  title: string;
  subtitle: string;
  divergenceAge: number;
  divergenceLabel: string;
  color: string;
  canonStatus: string;
  summary: string;
  keyEvents: string[];
  characters: string[];
  sagaSlugs: string[];
  sourceRef: string;
}

export const PARALLEL_TIMELINES: ParallelTimelineBranch[] = [
  {
    id: "cyborgs-future-trunks",
    group: "cyborgs",
    title: "Futur de Trunks (Histoire 2)",
    subtitle: "Arc Cyborgs & Cell — Ligne temporelle d'origine de Trunks",
    divergenceAge: 764,
    divergenceLabel: "Divergence à l'Âge 764 (arrivée de Trunks)",
    color: "#38bdf8",
    canonStatus: "Canon Absolu (Manga Tomes 28–35)",
    summary:
      "Dans cette ligne temporelle, Goku succombe à un virus cardiaque en Âge 766 avant l'apparition des Cyborgs. C-17 et C-18 éliminent les Z-Warriors en Âge 767. Trunks survit, voyage dans le passé (Âge 764 puis 767), acquiert la puissance nécessaire dans la Salle de l'Esprit et du Temps, puis revient en Âge 785 pour détruire C-17, C-18 et Cell.",
    keyEvents: [
      "Âge 764 : Goku utilise le Déplacement Instantané pour vaincre Mecha Freeza et King Cold.",
      "Âge 766 : Mort de Goku des suites d'une maladie cardiaque.",
      "Âge 767 (12 mai) : Apparition de C-17 et C-18 ; mort de Vegeta, Piccolo, Krilin, Yamcha et Tenshinhan.",
      "Âge 780 : Mort de Gohan du Futur ; éveil de Trunks au Super Saiyan.",
      "Âge 784–785 : Retour de Trunks après les Cell Games ; destruction de C-17, C-18 et Cell.",
    ],
    characters: ["Trunks du Futur", "Gohan du Futur", "Bulma du Futur", "C-17", "C-18", "Cell"],
    sagaSlugs: ["androids", "cell"],
    sourceRef: "Manga Tomes 28–35 & Chōzenshū 4, pp. 22–23",
  },
  {
    id: "cyborgs-cell-timeline",
    group: "cyborgs",
    title: "Timeline de Cell (Histoire 3)",
    subtitle: "Origine du Cell parfait qui envahit la timeline principale",
    divergenceAge: 763,
    divergenceLabel: "Cell remonte de l'Âge 788 jusqu'en Âge 763",
    color: "#84cc16",
    canonStatus: "Canon Absolu (Manga Tomes 30–35)",
    summary:
      "Une ligne temporelle parallèle à celle du Futur de Trunks : Trunks y parvient à désactiver C-17 et C-18 (grâce aux plans obtenus dans la Timeline 4). En Âge 788, alors qu'il s'apprête à repartir dans le passé, Cell l'assassine par surprise, vole sa machine à voyager dans le temps réglée sur l'Âge 763, et s'enfouit sous terre pendant 4 ans dans notre timeline.",
    keyEvents: [
      "Âge 766–767 : Mort de Goku et massacre des Z-Warriors par C-17 et C-18.",
      "Âge 784–785 : Trunks désactive C-17 et C-18 à l'aide du dispositif de Bulma.",
      "Âge 788 : Cell tue Trunks, régresse à l'état d'œuf et vole la machine temporelle vers l'Âge 763.",
    ],
    characters: ["Cell", "Trunks (tué)", "Bulma"],
    sagaSlugs: ["cell"],
    sourceRef: "Manga Tome 31, Ch. 363 & Chōzenshū 4, p. 21",
  },
  {
    id: "cyborgs-unseen",
    group: "cyborgs",
    title: "Timeline Inconnue (Histoire 4)",
    subtitle: "La 4e ligne temporelle déduite de l'arc Cell",
    divergenceAge: 767,
    divergenceLabel: "Branche parallèle aux Cell Games (Âge 767)",
    color: "#a3e635",
    canonStatus: "Canon Absolu (implicite dans le Manga)",
    summary:
      "Puisque le Trunks de la Timeline de Cell possédait la télécommande d'arrêt des Cyborgs sans que Cell soit présent lors des événements de l'Âge 767, cette 4e timeline correspond à un passé visité par ce Trunks où les Cyborgs ont été désactivés.",
    keyEvents: [
      "Âge 764–767 : Visite d'un Trunks alternatif qui repart avec les plans de désactivation.",
      "Absence de l'intrusion de Cell venu de l'Âge 788.",
    ],
    characters: ["Trunks alternatif", "Bulma", "Krilin"],
    sagaSlugs: ["androids", "cell"],
    sourceRef: "Chōzenshū 4 & Daizenshuu 7 (Tableau des mondes parallèles)",
  },
  {
    id: "dbs-future-zamasu",
    group: "dbs_future",
    title: "Arc Futur DBS & Anneaux du Temps",
    subtitle: "Goku Black, Zamasu & nouvelle branche de Whis",
    divergenceAge: 779,
    divergenceLabel: "Divergence à l'Âge 779–780 (Anneaux du Temps)",
    color: "#22d3ee",
    canonStatus: "Canon Supervisé (DBS Manga Tomes 2–4 & Anime)",
    summary:
      "Un nouvel Anneau du Temps vert naît lorsque Beerus élimine le Zamasu du présent, tandis qu'un autre Zamasu d'une branche non altérée vole le corps de Goku (Goku Black) avec les Super Dragon Balls. Il rejoint le Futur de Trunks, fusionne en Zamasu Fusionné, et pousse Goku à appeler Zeno du Futur qui efface cet univers. Whis crée alors une nouvelle branche temporelle où Trunks et Mai coexistent avec leurs doubles.",
    keyEvents: [
      "Âge 779/780 (Présent) : Beerus détruit Zamasu, créant une scission temporelle.",
      "Timeline de Goku Black : Zamasu tue Gowasu, vole le corps de Goku et assassine Goku et sa famille.",
      "Futur de Trunks (Âge 796 env.) : Infiltration de Goku Black & Zamasu ; invocation de Vegetto Blue.",
      "Effacement total de la timeline par Zeno du Futur ; Whis envoie Trunks et Mai vers une nouvelle branche.",
    ],
    characters: [
      "Trunks du Futur",
      "Mai",
      "Goku Black",
      "Zamasu",
      "Vegetto",
      "Zeno du Futur",
      "Whis",
    ],
    sagaSlugs: ["future-trunks"],
    sourceRef: "Dragon Ball Super Tomes 2–4 & Épisodes 47–67",
  },
  {
    id: "dragon-ball-sd",
    group: "spin_off",
    title: "Dragon Ball SD",
    subtitle: "Réinterprétation parodique et condensée (Naho Ōishi)",
    divergenceAge: 749,
    divergenceLabel: "Réécriture parallèle dès l'Âge 749",
    color: "#fbbf24",
    canonStatus: "Spin-off Officiel (Saikyō Jump)",
    summary:
      "Manga dérivé dessiné par Naho Ōishi depuis 2010 dans Saikyō Jump. Les personnages sont en version Super Deformed (SD) et l'histoire reprend les grands arcs de Dragon Ball et Dragon Ball Z avec de nombreux gags, des raccourcis humoristiques et des anachronismes assumés (ex. référence à Beerus ou aux transformations avancées).",
    keyEvents: [
      "Quête des Dragon Ball et affrontements contre Pilaf, l'Armée du Red Ribbon et Piccolo Daimaō en version comique.",
      "Arcs Saiyan, Namek, Cyborgs et Majin Buu revisités avec bris du 4e mur.",
    ],
    characters: ["Goku (SD)", "Bulma", "Vegeta", "Freeza", "Cell"],
    sagaSlugs: ["pilaf", "saiyan", "namek", "cell", "buu"],
    sourceRef: "Dragon Ball SD (Naho Ōishi, Shueisha / Saikyō Jump)",
  },
  {
    id: "xenoverse",
    group: "games",
    title: "Dragon Ball Xenoverse (1 & 2)",
    subtitle: "Conton City & la Patrouille du Temps (Âge 850+)",
    divergenceAge: 761,
    divergenceLabel: "Altérations historiques sur toute la frise (Âge 850+)",
    color: "#c084fc",
    canonStatus: "Non-canon Dérivé (Jeux vidéo)",
    summary:
      "À Toki Toki City puis Conton City (Âge 850+), la Kaïōshin du Temps (Chronoa) et Trunks Xeno recrutent des Patrouilleurs du Temps pour corriger les distorsions historiques créées par Towa, Mira, Demigra et Fu. Chaque faille forme un rouleau temporel divergent (ex. Raditz esquivant le Makankōsappō, Majin Vegeta ou Broly surgissant hors de leur époque).",
    keyEvents: [
      "Âge 850 : Fondation de la Patrouille du Temps à Toki Toki City (Xenoverse 1).",
      "Âge 852 : Expansion à Conton City ; affrontements contre Towa, Mira et les Briseurs de Masques (Xenoverse 2).",
      "Interventions sur les âges 761, 762, 767, 774 et sur l'époque de Bardock / Future Gohan.",
    ],
    characters: ["Chronoa (Kaïōshin du Temps)", "Trunks Xeno", "Towa", "Mira", "Demigra", "Fu"],
    sagaSlugs: ["time-kaioshin"],
    sourceRef: "Dragon Ball Xenoverse 1 & 2 (Dimps / Bandai Namco)",
  },
  {
    id: "sdbh",
    group: "games",
    title: "Super Dragon Ball Heroes (SDBH)",
    subtitle: "Planète Prison, Big Bang Mission & Guerre Spatio-Temporelle",
    divergenceAge: 780,
    divergenceLabel: "Croisement de la Timeline Principale & du monde Xeno",
    color: "#f43f5e",
    canonStatus: "Non-canon Dérivé (Anime promotionnel & Arcade)",
    summary:
      "Univers promotionnel où les héros de la continuité principale (Goku, Vegeta en Super Saiyan Blue) rencontrent leurs homologues de la Patrouille du Temps issus d'une chronologie parallèle (Goku Xeno, Vegeta Xeno maîtrisant le Super Saiyan 4). Fu orchestre des expériences inter-dimensionnelles sur la Planète Prison, l'Arbre de l'Univers et le Faux Univers.",
    keyEvents: [
      "Saga Planète Prison : Enlèvement de Trunks du Futur ; affrontement contre Cumber et Cooler doré.",
      "Saga Conflit Universel : Attaque de Hearts et Zamasu sur les univers.",
      "Mission Big Bang & Guerre Spatio-Temporelle : Arbre de l'Univers, Goku Noir Masqué et Aeos.",
    ],
    characters: ["Goku Xeno", "Vegeta Xeno", "Fu", "Cumber", "Hearts", "Aeos"],
    sagaSlugs: [
      "super-dragon-ball-heroes",
      "prison-planet",
      "universe-creation",
      "new-space-time-war",
      "big-bang-mission",
    ],
    sourceRef: "Super Dragon Ball Heroes (Anime promotionnel & Arcade)",
  },
];

interface EventOverrideMeta {
  age_month?: number | null;
  age_day?: number | null;
  dateNote?: string;
  seriesKey: SeriesKey;
  canonTier: CanonTier;
  source_ref?: string;
  sagaSlugs?: string[];
  arcSlugs?: string[];
  episodeRanges?: EpisodeHint[];
  movieSlugs?: string[];
  mangaRef?: string;
  branchIds?: string[];
  characterAges?: CharacterAgeEntry[];
  quotes?: TimelineQuote[];
}

/**
 * Enrichment keyed by existing `db_timeline_events.id` (from PostgreSQL)
 * using exact Chōzenshū 4 / Daizenshuu 7 month & day data.
 */
const DB_EVENT_OVERRIDES: Record<number, EventOverrideMeta> = {
  2: {
    seriesKey: "origins",
    canonTier: "canon_absolu",
    dateNote: "Env. 5 000 000 av. J.-C. (Chōzenshū 4, p. 9)",
    source_ref: "Chōzenshū 4, p. 9 & Daizenshuu 7, p. 16",
    sagaSlugs: ["buu"],
    arcSlugs: ["kid-buu"],
    episodeRanges: [{ series: "DBZ", from: 277, to: 278 }],
    mangaRef: "Manga Tome 42",
  },
  1: {
    seriesKey: "origins",
    canonTier: "extension",
    dateNote: "Âge -4237 (Chōzenshū 4, p. 9 : scission/scellement de Bibidi)",
    source_ref: "Chōzenshū 4, p. 9 & Daizenshuu 7, p. 16",
  },
  3: {
    seriesKey: "origins",
    canonTier: "canon_absolu",
    dateNote: "Env. Âge -238 (Chōzenshū 4, p. 9)",
    source_ref: "Chōzenshū 4, p. 9 & Daizenshuu 7, p. 16",
  },
  4: {
    seriesKey: "origins",
    canonTier: "extension",
    dateNote: "Env. Âge 250 / 261 (Chōzenshū 4, p. 10)",
    source_ref: "Chōzenshū 4, p. 10 & Daizenshuu 7, p. 17",
  },
  22: {
    seriesKey: "origins",
    canonTier: "canon_absolu",
    source_ref: "Chōzenshū 4, p. 10 & Daizenshuu 7, p. 17",
    sagaSlugs: ["namek"],
    mangaRef: "Manga Tome 22",
  },
  5: {
    seriesKey: "origins",
    canonTier: "extension",
    source_ref: "Chōzenshū 4, p. 10 & Daizenshuu 7, p. 17",
  },
  23: {
    seriesKey: "origins",
    canonTier: "extension",
    source_ref: "Chōzenshū 4, p. 10 & Daizenshuu 7, p. 17",
  },
  24: {
    seriesKey: "origins",
    canonTier: "extension",
    source_ref: "Chōzenshū 4, p. 10 & Daizenshuu 7, p. 17",
  },
  6: {
    seriesKey: "origins",
    canonTier: "canon_absolu",
    source_ref: "Chōzenshū 4, p. 10 & Daizenshuu 7, p. 17",
    sagaSlugs: ["piccolo-daimao"],
    episodeRanges: [{ series: "DB", from: 102, to: 105 }],
    mangaRef: "Manga Tome 12",
  },
  7: {
    seriesKey: "origins",
    canonTier: "extension",
    dateNote: "Env. Âge 550 (Chōzenshū 4, p. 10)",
    source_ref: "Chōzenshū 4, p. 10 & Daizenshuu 7, p. 18",
  },
  25: {
    seriesKey: "origins",
    canonTier: "extension",
    dateNote: "Env. Âge 650 (Chōzenshū 4, p. 10)",
    source_ref: "Chōzenshū 4, p. 10 & Daizenshuu 7, p. 18",
  },
  8: {
    seriesKey: "origins",
    canonTier: "extension",
    dateNote: "Âge 720–730 (Chōzenshū 4, p. 11)",
    source_ref: "Chōzenshū 4, p. 11 & Daizenshuu 7, p. 18",
  },
  26: {
    seriesKey: "origins",
    canonTier: "extension",
    source_ref: "Chōzenshū 4, p. 12 & Daizenshuu 7, p. 19",
  },
  27: {
    seriesKey: "origins",
    canonTier: "extension",
    age_month: 5,
    age_day: 8,
    dateNote: "Âge 733 (8 mai : couronnement du Roi de la Terre)",
    source_ref: "Chōzenshū 4, p. 12 & Daizenshuu 7, p. 19",
  },
  28: {
    seriesKey: "origins",
    canonTier: "extension",
    source_ref: "Chōzenshū 4, p. 12 & Daizenshuu 7, p. 19",
  },
  9: {
    seriesKey: "DB",
    canonTier: "canon_absolu",
    age_month: 6,
    dateNote: "Juin–Août (Chōzenshū 4, p. 12)",
    source_ref: "Chōzenshū 4, p. 12 & Dragon Ball Minus",
    sagaSlugs: ["saga_bardock"],
    mangaRef: "Dragon Ball Minus (Jaco)",
  },
  29: {
    seriesKey: "DB",
    canonTier: "canon_absolu",
    source_ref: "Chōzenshū 4, p. 12 & Daizenshuu 7, p. 19",
    mangaRef: "Manga Tome 1",
  },
  10: {
    seriesKey: "DB",
    canonTier: "canon_absolu",
    age_month: 9,
    age_day: 1,
    dateNote: "1er–14 sept. (Chōzenshū 4, p. 14 : début de la quête)",
    source_ref: "Chōzenshū 4, p. 14 & Manga Tome 1",
    sagaSlugs: ["pilaf"],
    arcSlugs: ["pilaf-quest"],
    episodeRanges: [{ series: "DB", from: 1, to: 13 }],
    mangaRef: "Manga Tomes 1–2",
    characterAges: [
      { name: "Son Goku", age: "12 ans" },
      { name: "Bulma", age: "16 ans" },
      { name: "Yamcha", age: "16 ans" },
      { name: "Oolong", age: "9 ans" },
      { name: "Krilin", age: "13 ans" },
    ],
    quotes: [
      {
        text: "Le 1er septembre de l'Âge 749, Bulma, en vacances d'été, rencontre Son Goku dans les montagnes. Son souvenir de grand-père s'avère être la Dragon Ball à 4 étoiles.",
        source: "Chōzenshū 4, p. 14 & Daizenshuu 7, p. 18",
      },
      {
        text: "Sors d'ici, Dragon Sacré ! Et exauce mon souhait !",
        speaker: "Oolong (empêchant Pilaf)",
        source: "Manga Tome 2, Ch. 20",
      },
    ],
  },
  11: {
    seriesKey: "DB",
    canonTier: "canon_absolu",
    age_month: 5,
    age_day: 7,
    dateNote: "7 mai (21e Tournoi) à Juillet (Tour Karin) — Chōzenshū 4, p. 16",
    source_ref: "Chōzenshū 4, p. 16 & Daizenshuu 7, p. 21",
    sagaSlugs: ["tournament-21", "red-ribbon", "uranai-baba"],
    arcSlugs: ["muscle-tower", "tour-karin"],
    episodeRanges: [{ series: "DB", from: 14, to: 83 }],
    mangaRef: "Manga Tomes 3–9",
    characterAges: [
      { name: "Son Goku", age: "13 ans" },
      { name: "Krilin", age: "14 ans" },
      { name: "Bulma", age: "17 ans" },
      { name: "Kame Sennin", age: "320 ans" },
    ],
    quotes: [
      {
        text: "Au 21e Tenkaichi Budokai le 7 mai, Jackie Chun remporte le titre face à Goku. Au 3e jour d'entraînement, Goku s'empare de l'Eau Sacrée auprès de Maître Karin.",
        source: "Chōzenshū 4, p. 16",
      },
    ],
  },
  12: {
    seriesKey: "DB",
    canonTier: "canon_absolu",
    age_month: 5,
    age_day: 7,
    dateNote: "5–9 mai (Chōzenshū 4, p. 17)",
    source_ref: "Chōzenshū 4, p. 17 & Daizenshuu 7, p. 22",
    sagaSlugs: ["tournament-22b", "piccolo-daimao"],
    episodeRanges: [{ series: "DB", from: 84, to: 132 }],
    mangaRef: "Manga Tomes 10–14",
    characterAges: [
      { name: "Son Goku", age: "16 ans" },
      { name: "Tenshinhan", age: "20 ans" },
      { name: "Krilin", age: "17 ans" },
    ],
    quotes: [
      {
        text: "Le 9 mai de l'Âge 753, Goku terrasse Piccolo Daimaō. Ma Junior naît d'un œuf, et Goku entame 3 ans d'entraînement au Sanctuaire de Dieu.",
        source: "Chōzenshū 4, p. 17",
      },
    ],
  },
  13: {
    seriesKey: "DB",
    canonTier: "canon_absolu",
    age_month: 5,
    age_day: 7,
    dateNote: "7–8 mai (Chōzenshū 4, p. 17)",
    source_ref: "Chōzenshū 4, p. 17 & Daizenshuu 7, p. 23",
    sagaSlugs: ["tournament-23"],
    episodeRanges: [{ series: "DB", from: 133, to: 153 }],
    mangaRef: "Manga Tomes 14–16",
    characterAges: [
      { name: "Son Goku", age: "18–19 ans" },
      { name: "Chichi", age: "19 ans" },
      { name: "Piccolo (Ma Junior)", age: "3 ans" },
    ],
    quotes: [
      {
        text: "Le 7 mai de l'Âge 756, Goku (18 ans) se fiance à Chichi en plein match et remporte pour la première fois le Tenkaichi Budokai face à Ma Junior.",
        source: "Chōzenshū 4, p. 17",
      },
    ],
  },
  14: {
    seriesKey: "DBZ",
    canonTier: "canon_absolu",
    age_month: 10,
    age_day: 12,
    dateNote: "12 octobre (Chōzenshū 4, p. 19)",
    source_ref: "Chōzenshū 4, p. 19 & Daizenshuu 7, p. 24",
    sagaSlugs: ["saiyan"],
    arcSlugs: ["raditz-arc"],
    episodeRanges: [{ series: "DBZ", from: 1, to: 8 }],
    mangaRef: "Manga Tome 17",
    characterAges: [
      { name: "Son Goku", age: "24 ans" },
      { name: "Son Gohan", age: "4 ans" },
      { name: "Piccolo", age: "8 ans" },
      { name: "Bulma", age: "28 ans" },
    ],
    quotes: [
      {
        text: "Tu es un Saiyan, Kakarot ! Tu as été envoyé sur cette planète pour en exterminer les habitants !",
        speaker: "Raditz",
        source: "Manga Tome 17, Ch. 197",
      },
    ],
  },
  15: {
    seriesKey: "DBZ",
    canonTier: "canon_absolu",
    age_month: 11,
    age_day: 3,
    dateNote: "3 nov. (Saiyans sur Terre) → 18–24 déc. (Namek) — Chōzenshū 4, pp. 19–21",
    source_ref: "Chōzenshū 4, pp. 19–21 & Daizenshuu 7, pp. 25–27",
    sagaSlugs: ["saiyan", "namek", "saga_freezer"],
    arcSlugs: ["vegeta-nappa", "namek-arrival", "ginyu-force", "frieza-final"],
    episodeRanges: [{ series: "DBZ", from: 9, to: 107 }],
    mangaRef: "Manga Tomes 18–28",
    characterAges: [
      { name: "Son Goku", age: "25 ans" },
      { name: "Son Gohan", age: "5 ans" },
      { name: "Vegeta", age: "30 ans" },
      { name: "Krilin", age: "26 ans" },
    ],
    quotes: [
      {
        text: "Je suis le Saiyan venu de la Terre pour t'abattre... Le guerrier calme au cœur pur, éveillé par la colère... Son Goku, le Super Saiyan !",
        speaker: "Son Goku",
        source: "Manga Tome 27, Ch. 318",
      },
      {
        text: "Ce n'est plus seulement Son Goku... c'est le guerrier légendaire, le Super Saiyan !",
        source: "Chōzenshū 4, p. 4 & p. 21",
      },
    ],
  },
  30: {
    seriesKey: "DBZ",
    canonTier: "extension",
    age_month: 5,
    age_day: 3,
    dateNote: "3 mai & 10 sept. (Chōzenshū 4, p. 21)",
    source_ref: "Chōzenshū 4, p. 21 & Daizenshuu 7, p. 27",
    sagaSlugs: ["retour_sur_terre"],
    episodeRanges: [{ series: "DBZ", from: 108, to: 118 }],
    branchIds: ["cyborgs-cell-timeline"],
  },
  16: {
    seriesKey: "DBZ",
    canonTier: "canon_absolu",
    age_month: 8,
    dateNote: "Août (Chōzenshū 4, pp. 21–22)",
    source_ref: "Chōzenshū 4, pp. 21–22 & Manga Tome 28",
    sagaSlugs: ["androids"],
    arcSlugs: ["androids-arrival"],
    episodeRanges: [{ series: "DBZ", from: 118, to: 125 }],
    mangaRef: "Manga Tome 28",
    branchIds: ["cyborgs-future-trunks"],
    characterAges: [
      { name: "Trunks du Futur", age: "17 ans" },
      { name: "Son Goku", age: "27 ans" },
      { name: "Vegeta", age: "32 ans" },
    ],
    quotes: [
      {
        text: "Dans trois ans, le 12 mai à 10 heures du matin, sur une île à 9 km au sud-ouest de la Capitale du Sud, deux êtres terrifiants apparaîtront.",
        speaker: "Trunks du Futur",
        source: "Manga Tome 28, Ch. 334",
      },
    ],
  },
  31: {
    seriesKey: "DBZ",
    canonTier: "canon_absolu",
    source_ref: "Chōzenshū 4, p. 22 & Daizenshuu 7, p. 28",
    sagaSlugs: ["androids"],
    episodeRanges: [{ series: "DBZ", from: 126, to: 126 }],
    mangaRef: "Manga Tome 28",
  },
  17: {
    seriesKey: "DBZ",
    canonTier: "canon_absolu",
    age_month: 5,
    age_day: 26,
    dateNote: "12–26 mai (Chōzenshū 4, pp. 22–23 : Cell Games le 26 mai)",
    source_ref: "Chōzenshū 4, pp. 22–23 & Daizenshuu 7, pp. 29–30",
    sagaSlugs: ["androids", "cell"],
    arcSlugs: ["androids-arrival", "imperfect-cell", "cell-games"],
    episodeRanges: [{ series: "DBZ", from: 126, to: 194 }],
    mangaRef: "Manga Tomes 29–35",
    branchIds: ["cyborgs-future-trunks", "cyborgs-cell-timeline", "cyborgs-unseen"],
    characterAges: [
      { name: "Son Gohan", age: "10 ans (11 ans physiques)" },
      { name: "Son Goku", age: "30 ans (31 ans physiques)" },
      { name: "Vegeta", age: "35 ans (37 ans physiques)" },
      { name: "Trunks du Futur", age: "20 ans (22 ans physiques)" },
    ],
    quotes: [
      {
        text: "Le 26 mai à midi, le Cell Game débute. Gohan terrasse Cell, puis Trunks retourne dans son futur.",
        source: "Chōzenshū 4, p. 23",
      },
    ],
  },
  18: {
    seriesKey: "DBZ",
    canonTier: "canon_absolu",
    age_month: 5,
    age_day: 7,
    dateNote: "7–8 mai (Chōzenshū 4, pp. 24–25)",
    source_ref: "Chōzenshū 4, pp. 24–25 & Daizenshuu 7, pp. 31–32",
    sagaSlugs: ["great-saiyaman", "buu"],
    arcSlugs: ["majin-buu-awakening", "fusion-arc", "kid-buu"],
    episodeRanges: [{ series: "DBZ", from: 200, to: 288 }],
    mangaRef: "Manga Tomes 36–42",
    characterAges: [
      { name: "Son Gohan", age: "16–17 ans" },
      { name: "Son Goten", age: "7 ans" },
      { name: "Trunks", age: "8 ans" },
      { name: "Videl", age: "17 ans" },
    ],
    quotes: [
      {
        text: "Tu es un type formidable ! Tu as tout donné... J'espère que tu renaîtras en quelqu'un de bien la prochaine fois !",
        speaker: "Son Goku (avant le Super Genkidama)",
        source: "Manga Tome 42, Ch. 516",
      },
    ],
  },
  19: {
    seriesKey: "DBS",
    canonTier: "canon_supervise",
    age_month: 8,
    dateNote: "Août / Âge 778 (Chōzenshū 4, p. 25 : 5 mai / anniversaire de Bulma)",
    source_ref: "Chōzenshū 4, p. 25 & Dragon Ball Super Tome 1",
    sagaSlugs: ["god"],
    arcSlugs: ["beerus-arc"],
    episodeRanges: [{ series: "DBS", from: 1, to: 14 }],
    movieSlugs: ["dragon-ball-z-movie-14-kami-to-kami"],
    mangaRef: "DBS Tome 1",
    characterAges: [
      { name: "Bulma", age: "45 ans" },
      { name: "Son Goku", age: "41 ans" },
      { name: "Vegeta", age: "46 ans" },
    ],
    quotes: [
      {
        text: "Le Dieu de la Destruction Beerus s'éveille. Six Saiyans au cœur pur unissent leurs forces et Goku devient le Super Saiyan God.",
        source: "Chōzenshū 4, pp. 25 & 32",
      },
    ],
  },
  20: {
    seriesKey: "DBS",
    canonTier: "canon_supervise",
    source_ref: "Dragon Ball Super Tomes 7–9",
    sagaSlugs: ["tournament-of-power"],
    arcSlugs: ["top-recruitment"],
    episodeRanges: [{ series: "DBS", from: 77, to: 131 }],
    mangaRef: "DBS Tomes 7–9",
    characterAges: [
      { name: "Son Goku", age: "43 ans" },
      { name: "Bra", age: "Nouveau-née" },
      { name: "Pan", age: "1 an" },
    ],
  },
  32: {
    seriesKey: "DBS",
    canonTier: "canon_supervise",
    source_ref: "Dragon Ball Super Tome 6 & Manga Tome 42",
    sagaSlugs: ["tournament-of-power"],
    episodeRanges: [{ series: "DBS", from: 83, to: 83 }],
    mangaRef: "DBS Tome 6",
  },
  21: {
    seriesKey: "EndOfZ",
    canonTier: "canon_absolu",
    age_month: 5,
    age_day: 7,
    dateNote: "7 mai (Chōzenshū 4, p. 25)",
    source_ref: "Chōzenshū 4, p. 25 & Daizenshuu 7, p. 33",
    sagaSlugs: ["buu"],
    episodeRanges: [{ series: "DBZ", from: 289, to: 291 }],
    mangaRef: "Manga Tome 42 (Ch. 518–519)",
    characterAges: [
      { name: "Son Goku", age: "47 ans" },
      { name: "Pan", age: "4 ans" },
      { name: "Uub", age: "10 ans" },
      { name: "Bulma", age: "51 ans" },
      { name: "Vegeta", age: "52 ans" },
    ],
    quotes: [
      {
        text: "Le 7 mai de l'Âge 784, au 28e Tenkaichi Budokai, Goku s'envole avec Uub pour l'entraîner.",
        source: "Chōzenshū 4, p. 25",
      },
    ],
  },
};

/**
 * Additional verified Chōzenshū 4 / Daizenshuu 7 / Super / Daima / GT milestones
 * to ensure complete chronological coverage with exact year & month precision.
 */
const SUPPLEMENTAL_EVENTS: (Omit<
  EnrichedTimelineEvent,
  "resolvedSagas" | "resolvedArcs" | "resolvedMedia" | "characterAges" | "quotes"
> & {
  characterAges?: CharacterAgeEntry[];
  quotes?: TimelineQuote[];
})[] = [
  {
    id: 9001,
    age_year: -75000000,
    age_month: null,
    age_day: null,
    era: "pre-history",
    title: "Scellement du Vieux Kaïōshin dans la Z-Sword",
    title_ja: "老界王神がゼットソードに封じ込められる",
    description:
      "Le Kaïōshin d'il y a 15 générations (Vieux Kaïōshin) est scellé dans la légendaire Z-Sword sur la planète des Kaïōshins par Beerus, le Dieu de la Destruction.",
    characters_involved: ["Vieux Kaïōshin", "Beerus"],
    source_ref: "Chōzenshū 4, p. 9 & Manga Tome 40",
    canon: true,
    order_idx: 1,
    seriesKey: "origins",
    canonTier: "canon_absolu",
    dateNote: "Env. 75 000 000 av. J.-C. (Chōzenshū 4, p. 9)",
    sagaSlugs: ["buu"],
    arcSlugs: ["majin-buu-awakening"],
    episodeRanges: [{ series: "DBZ", from: 249, to: 250 }],
    movieSlugs: [],
    mangaRef: "Manga Tome 40",
    branchIds: [],
  },
  {
    id: 9002,
    age_year: 749,
    age_month: 4,
    age_day: null,
    era: "jeunesse-goku",
    title: "Découverte des premières Dragon Balls par Bulma",
    title_ja: "ブルマ、二星球と五星球を発見",
    description:
      "Début avril, Bulma entre au lycée de la Capitale de l'Ouest et découvre la Dragon Ball à 2 étoiles dans le grenier familial, puis celle à 5 étoiles dans une vallée au nord, avant de partir en quête durant les vacances d'été.",
    characters_involved: ["Bulma"],
    source_ref: "Chōzenshū 4, p. 14 & Manga Tome 1",
    canon: true,
    order_idx: 10,
    seriesKey: "DB",
    canonTier: "canon_absolu",
    dateNote: "Début avril (Chōzenshū 4, p. 14)",
    sagaSlugs: ["pilaf"],
    arcSlugs: ["pilaf-quest"],
    episodeRanges: [{ series: "DB", from: 1, to: 1 }],
    movieSlugs: [],
    mangaRef: "Manga Tome 1",
    branchIds: [],
  },
  {
    id: 9003,
    age_year: 757,
    age_month: 5,
    age_day: null,
    era: "jeunesse-goku",
    title: "Naissance de Son Gohan",
    title_ja: "孫悟飯が生まれる",
    description:
      "En mai de l'Âge 757, un an après le mariage de Goku et Chichi au Mont Frypan, naît leur premier fils, Son Gohan, nommé en hommage au grand-père adoptif de Goku.",
    characters_involved: ["Son Gohan", "Son Goku", "Chichi"],
    source_ref: "Chōzenshū 4, p. 17 & Daizenshuu 7, p. 23",
    canon: true,
    order_idx: 13,
    seriesKey: "DB",
    canonTier: "canon_absolu",
    dateNote: "Mai (Chōzenshū 4, p. 17)",
    sagaSlugs: ["saiyan"],
    arcSlugs: ["raditz-arc"],
    episodeRanges: [{ series: "DBZ", from: 1, to: 1 }],
    movieSlugs: [],
    mangaRef: "Manga Tome 17",
    branchIds: [],
  },
  {
    id: 9004,
    age_year: 763,
    age_month: 5,
    age_day: null,
    era: "saiyan-namek",
    title: "Arrivée de Cell (forme larvaire) depuis l'Âge 788",
    title_ja: "セルがタイムマシンでこの時代に到着",
    description:
      "Après avoir tué le Trunks de sa propre chronologie en Âge 788, Cell remonte le temps jusqu'à l'Âge 763 dans la machine temporelle et s'enfouit sous terre pendant 4 ans pour achever sa métamorphose.",
    characters_involved: ["Cell"],
    source_ref: "Chōzenshū 4, p. 21 & Manga Tome 31",
    canon: true,
    order_idx: 15,
    seriesKey: "DBZ",
    canonTier: "canon_absolu",
    dateNote: "Âge 763 (Chōzenshū 4, p. 21)",
    sagaSlugs: ["cell"],
    arcSlugs: ["imperfect-cell"],
    episodeRanges: [{ series: "DBZ", from: 141, to: 144 }],
    movieSlugs: [],
    mangaRef: "Manga Tome 31",
    branchIds: ["cyborgs-cell-timeline"],
  },
  {
    id: 9005,
    age_year: 774,
    age_month: 4,
    age_day: 7,
    era: "majin-buu",
    title: "Rentrée de Gohan à Orange Star High School & Great Saiyaman",
    title_ja: "悟飯がオレンジスター・ハイスクールに編入",
    description:
      "Le 7 avril, Gohan intègre le lycée d'Orange Star à Satan City et rencontre Videl. Le même jour, Bulma lui fabrique la montre-costume du Great Saiyaman, un mois avant le 25e Tenkaichi Budokai (7 mai).",
    characters_involved: ["Son Gohan", "Videl", "Bulma", "Goten"],
    source_ref: "Chōzenshū 4, p. 24 & Manga Tome 36",
    canon: true,
    order_idx: 18,
    seriesKey: "DBZ",
    canonTier: "canon_absolu",
    dateNote: "7–20 avril (Chōzenshū 4, p. 24)",
    sagaSlugs: ["great-saiyaman"],
    arcSlugs: [],
    episodeRanges: [{ series: "DBZ", from: 200, to: 209 }],
    movieSlugs: [],
    mangaRef: "Manga Tome 36",
    branchIds: [],
  },
  {
    id: 9006,
    age_year: 775,
    age_month: null,
    age_day: null,
    era: "majin-buu",
    title: "Dragon Ball Daima — L'aventure dans le Royaume des Démons",
    title_ja: "ドラゴンボールDAIMA（大魔界の冒険）",
    description:
      "Environ un an après la défaite de Majin Buu, Gomah devient le nouveau Roi du Royaume des Démons et utilise les Dragon Balls de la Terre pour rajeunir Goku, Vegeta et leurs alliés. Goku part pour le Royaume des Démons avec Shin, Glorio et Panzy, où il éveille le Super Saiyan 4.",
    characters_involved: ["Son Goku", "Vegeta", "Kaïōshin (Shin)", "Glorio", "Panzy", "Gomah"],
    source_ref: "Dragon Ball Daima (Akira Toriyama)",
    canon: true,
    order_idx: 19,
    seriesKey: "Daima",
    canonTier: "canon_supervise",
    dateNote: "Env. Âge 775 (~1 an après Majin Buu)",
    sagaSlugs: ["daima"],
    arcSlugs: [],
    episodeRanges: [{ series: "DAIMA", from: 1, to: 20 }],
    movieSlugs: [],
    branchIds: [],
  },
  {
    id: 9007,
    age_year: 779,
    age_month: null,
    age_day: null,
    era: "super-dieux",
    title: "La Résurrection de 'F' & Tournoi Univers 6 vs Univers 7",
    title_ja: "フリーザ復活と第6宇宙vs第7宇宙破壊神選抜格闘試合",
    description:
      "Golden Freeza attaque la Terre mais est vaincu par Goku et Vegeta en Super Saiyan Blue. Peu après, Champa organise le tournoi entre les Univers 6 et 7 sur la Planète Sans Nom, révélant Hit et les Super Dragon Balls.",
    characters_involved: ["Son Goku", "Vegeta", "Freeza", "Beerus", "Champa", "Hit"],
    source_ref: "Dragon Ball Super Tomes 1–2",
    canon: true,
    order_idx: 20,
    seriesKey: "DBS",
    canonTier: "canon_supervise",
    sagaSlugs: ["golden-frieza", "champa"],
    arcSlugs: ["u6-tournament"],
    episodeRanges: [{ series: "DBS", from: 15, to: 46 }],
    movieSlugs: ["dragon-ball-z-movie-15-fukkatsu-no-f"],
    mangaRef: "DBS Tomes 1–2",
    branchIds: [],
  },
  {
    id: 9008,
    age_year: 779,
    age_month: 9,
    age_day: null,
    era: "super-dieux",
    title: "Crise de Goku Black & Zamasu — Divergence des Anneaux du Temps",
    title_ja: "未来トランクス編（ゴクウブラック＆ザマス）",
    description:
      "Trunks du Futur revient demander de l'aide face à Goku Black. L'enquête de Beerus et Whis mène à la destruction de Zamasu dans le présent, générant un nouvel Anneau du Temps. Dans le futur, Zamasu Fusionné est finalement effacé par Zeno du Futur.",
    characters_involved: [
      "Trunks du Futur",
      "Son Goku",
      "Vegeta",
      "Goku Black",
      "Zamasu",
      "Vegetto",
    ],
    source_ref: "Dragon Ball Super Tomes 2–4",
    canon: true,
    order_idx: 21,
    seriesKey: "DBS",
    canonTier: "canon_supervise",
    dateNote: "Fin Âge 779 / Début Âge 780",
    sagaSlugs: ["future-trunks"],
    arcSlugs: ["goku-black"],
    episodeRanges: [{ series: "DBS", from: 47, to: 67 }],
    movieSlugs: [],
    mangaRef: "DBS Tomes 2–4",
    branchIds: ["dbs-future-zamasu"],
  },
  {
    id: 9009,
    age_year: 780,
    age_month: 12,
    age_day: null,
    era: "super-dieux",
    title: "Dragon Ball Super : Broly",
    title_ja: "ドラゴンボール超 ブロリー",
    description:
      "Après le Tournoi du Pouvoir, Freeza retrouve Broly et son père Paragus sur la planète Vampa et les amène sur Terre. Face à la puissance démesurée de Broly, Goku et Vegeta fusionnent en Gogeta Super Saiyan Blue.",
    characters_involved: ["Son Goku", "Vegeta", "Broly", "Gogeta", "Freeza"],
    source_ref: "Dragon Ball Super : Broly (Script Akira Toriyama)",
    canon: true,
    order_idx: 23,
    seriesKey: "DBS",
    canonTier: "canon_supervise",
    dateNote: "Post-Tournoi du Pouvoir (Âge 780)",
    sagaSlugs: ["broly"],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: ["dragon-ball-super-broly"],
    branchIds: [],
  },
  {
    id: 9010,
    age_year: 781,
    age_month: null,
    age_day: null,
    era: "super-dieux",
    title: "Sagas Moro (Patrouille Galactique) & Granolah le Survivant",
    title_ja: "銀河パトロール囚人編・生残者グラノラ編",
    description:
      "Goku et Vegeta rejoignent la Patrouille Galactique pour arrêter Moro, le dévoreur de planètes. Peu après, sur la planète Céréale, Granolah et les Heeters poussent Goku à maîtriser l'Ultra Instinct véritable et Vegeta à éveiller l'Ultra Ego, avant l'apparition de Black Freeza.",
    characters_involved: ["Son Goku", "Vegeta", "Moro", "Merus", "Granolah", "Gas", "Freeza"],
    source_ref: "Dragon Ball Super Tomes 9–20",
    canon: true,
    order_idx: 24,
    seriesKey: "DBS",
    canonTier: "canon_supervise",
    sagaSlugs: ["moro", "granolah", "black-frieza", "galactic-patrol"],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: [],
    mangaRef: "DBS Tomes 9–20",
    branchIds: [],
  },
  {
    id: 9011,
    age_year: 783,
    age_month: null,
    age_day: null,
    era: "super-dieux",
    title: "Dragon Ball Super : Super Hero (Gohan Beast & Orange Piccolo)",
    title_ja: "ドラゴンボール超 スーパーヒーロー",
    description:
      "L'Armée du Red Ribbon ressuscitée (Magenta et le Dr Hedo) crée Gamma 1, Gamma 2 et Cell Max. Pendant que Goku et Vegeta s'entraînent chez Beerus, Piccolo éveille sa forme Orange Piccolo et Gohan atteint Gohan Beast pour vaincre Cell Max.",
    characters_involved: ["Son Gohan", "Piccolo", "Pan", "Gamma 1", "Gamma 2", "Cell Max"],
    source_ref: "Dragon Ball Super : Super Hero & DBS Tomes 21–23",
    canon: true,
    order_idx: 25,
    seriesKey: "DBS",
    canonTier: "canon_supervise",
    dateNote: "Âge 783 (Pan a 3 ans, 1 an avant le 28e Tenkaichi Budokai)",
    sagaSlugs: ["super-hero"],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: ["dragon-ball-super-super-hero"],
    mangaRef: "DBS Tomes 21–23",
    branchIds: [],
    characterAges: [
      { name: "Pan", age: "3 ans" },
      { name: "Son Gohan", age: "26 ans" },
      { name: "Son Goten", age: "16 ans" },
      { name: "Trunks", age: "17 ans" },
    ],
  },
  {
    id: 9012,
    age_year: 789,
    age_month: null,
    age_day: null,
    era: "fin-manga",
    title: "Dragon Ball GT — Quête des Black Star Dragon Balls & Saga Baby",
    title_ja: "ドラゴンボールGT（究極DB・ベビー編）",
    description:
      "Pilaf utilise par erreur les Dragon Balls aux étoiles noires et transforme Goku en enfant. Goku, Trunks et Pan parcourent l'espace, puis affrontent Baby, parasite Tsuful qui possède Vegeta. Goku atteint le Super Saiyan 4.",
    characters_involved: ["Son Goku", "Pan", "Trunks", "Baby", "Vegeta", "Uub"],
    source_ref: "Chōzenshū 4, pp. 26–27 & GT Perfect File Vol. 2, p. 45",
    canon: true,
    order_idx: 26,
    seriesKey: "GT",
    canonTier: "canon_supervise",
    dateNote: "Env. Âge 789 (Chōzenshū 4, pp. 26–27)",
    sagaSlugs: ["gt-black-star", "gt-baby"],
    arcSlugs: [],
    episodeRanges: [{ series: "DBGT", from: 1, to: 40 }],
    movieSlugs: [],
    branchIds: [],
    characterAges: [
      { name: "Son Goku", age: "52 ans (rajeuni à ~12 ans)" },
      { name: "Vegeta", age: "57 ans (~60 ans physiques)" },
      { name: "Pan", age: "9–10 ans" },
      { name: "Trunks", age: "23 ans" },
    ],
    quotes: [
      {
        text: "Dans GT, l'âge de Goku est de 52 ans par calcul simple, et Vegeta né en Âge 732 a 57 ans (environ 60 ans physiquement avec la Salle de l'Esprit et du Temps).",
        source: "Dragon Ball GT Perfect File Vol. 2, p. 45",
      },
    ],
  },
  {
    id: 9013,
    age_year: 790,
    age_month: null,
    age_day: null,
    era: "fin-manga",
    title: "Dragon Ball GT — Super C-17 & Les Dragons Maléfiques",
    title_ja: "ドラゴンボールGT（超17号・邪悪龍編）",
    description:
      "Le Dr Myuu et le Dr Gero ouvrent un portail entre l'Enfer et la Terre, créant Super C-17. Plus tard, l'énergie négative accumulée fissure les Dragon Balls et libère les 7 Dragons Maléfiques. Goku et Vegeta (SSJ4) fusionnent en Gogeta SSJ4 avant le Genkidama universel contre Li Shenron.",
    characters_involved: ["Son Goku", "Vegeta", "Gogeta SSJ4", "Super C-17", "Li Shenron"],
    source_ref: "Chōzenshū 4, p. 27 & GT Perfect File Vol. 2",
    canon: true,
    order_idx: 27,
    seriesKey: "GT",
    canonTier: "canon_supervise",
    dateNote: "Env. Âge 789–790 (Chōzenshū 4, p. 27)",
    sagaSlugs: ["gt-super-17", "gt-shadow-dragons"],
    arcSlugs: [],
    episodeRanges: [{ series: "DBGT", from: 41, to: 64 }],
    movieSlugs: [],
    branchIds: [],
    characterAges: [
      { name: "Son Goku", age: "53 ans" },
      { name: "Pan", age: "10 ans" },
    ],
  },
  {
    id: 9014,
    age_year: 889,
    age_month: 5,
    age_day: 7,
    era: "fin-manga",
    title: "64e Tenkaichi Budokai — Goku Jr. contre Vegeta Jr.",
    title_ja: "天下一武道会（孫悟空の子孫とベジータの子孫が闘う）",
    description:
      "Cent ans après le départ de Goku avec Shenron, la descendante âgée de Pan assiste au tournoi où s'affrontent Goku Jr. et Vegeta Jr., tous deux capables de devenir Super Saiyan.",
    characters_involved: ["Goku Jr.", "Vegeta Jr.", "Pan"],
    source_ref: "Chōzenshū 4, p. 27 & Dragon Ball GT Ép. 64",
    canon: true,
    order_idx: 28,
    seriesKey: "GT",
    canonTier: "canon_supervise",
    dateNote: "Env. Âge 889, 7 mai (Chōzenshū 4, p. 27)",
    sagaSlugs: ["gt-shadow-dragons"],
    arcSlugs: [],
    episodeRanges: [{ series: "DBGT", from: 64, to: 64 }],
    movieSlugs: [],
    branchIds: [],
    characterAges: [
      { name: "Pan", age: "Env. 109–110 ans" },
      { name: "Goku Jr.", age: "Env. 9–10 ans" },
    ],
    quotes: [
      {
        text: "Le 7 mai de l'Âge 889, lors du Tenkaichi Budokai, le descendant de Son Goku et le descendant de Vegeta s'affrontent en finale.",
        source: "Chōzenshū 4, p. 27 & GT Perfect File Vol. 2",
      },
    ],
  },
  {
    id: 9015,
    age_year: -739,
    age_month: null,
    age_day: null,
    era: "pre-history",
    title: "Annin prend la garde du Four Octogonal (Hakkero)",
    title_ja: "アンニン、八卦炉の管理を始める",
    description:
      "Annin (Taijō Rōkun) prend en charge le Four Octogonal (Hakkero) situé au Mont Gogyō, à la frontière entre l'Au-delà et le monde des vivants.",
    characters_involved: ["Annin"],
    source_ref: "Chōzenshū 4, p. 9",
    canon: true,
    order_idx: 3,
    seriesKey: "origins",
    canonTier: "extension",
    dateNote: "Âge -739 (Chōzenshū 4, p. 9)",
    sagaSlugs: ["tournament-23"],
    arcSlugs: [],
    episodeRanges: [{ series: "DB", from: 149, to: 153 }],
    movieSlugs: [],
    branchIds: [],
  },
  {
    id: 9016,
    age_year: 650,
    age_month: 5,
    age_day: 7,
    era: "pre-history",
    title: "1er Tenkaichi Budokai",
    title_ja: "第1回天下一武道会開催",
    description:
      "Le tout premier Tenkaichi Budokai est organisé le 7 mai de l'Âge 650. Vers la même époque, Kame Sennin trouve la Dragon Ball à 3 étoiles au fond des océans.",
    characters_involved: ["Kame Sennin"],
    source_ref: "Chōzenshū 4, p. 10 & Daizenshuu 7, p. 18",
    canon: true,
    order_idx: 7,
    seriesKey: "origins",
    canonTier: "extension",
    dateNote: "7 mai (Chōzenshū 4, p. 10)",
    sagaSlugs: [],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: [],
    branchIds: [],
    characterAges: [{ name: "Kame Sennin", age: "220 ans" }],
  },
  {
    id: 9017,
    age_year: 739,
    age_month: null,
    age_day: null,
    era: "jeunesse-goku",
    title: "Arrivée de Jaco le Patrouilleur Galactique sur Terre",
    title_ja: "銀河パトロール隊員ジャコ、地球に不時着",
    description:
      "Dix ans avant la rencontre de Bulma et Goku, Jaco Teirimentenpibosshi est envoyé par la Patrouille Galactique pour stopper un bébé Saiyan dangereux (Kakarot). Il manque l'arrivée de la capsule de Goku, s'écrase sur l'île d'Ōmori et se lie d'amitié avec le professeur Ōmori et Tights, la sœur aînée de Bulma.",
    characters_involved: ["Jaco", "Tights", "Professeur Ōmori", "Bulma (enfant)"],
    source_ref: "Jaco the Galactic Patrolman (Ch. 1–11) & Dragon Ball Minus",
    canon: true,
    order_idx: 9,
    seriesKey: "DB",
    canonTier: "canon_absolu",
    dateNote: "Âge 739 (10 ans avant Âge 749 — Jaco Ch. 11)",
    sagaSlugs: ["golden-frieza", "moro"],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: [],
    mangaRef: "Jaco the Galactic Patrolman (Tome unique)",
    branchIds: [],
    characterAges: [
      { name: "Bulma", age: "6 ans" },
      { name: "Son Goku", age: "2 ans" },
      { name: "Tights", age: "17 ans" },
    ],
    quotes: [
      {
        text: "Je suis Jaco, de la Patrouille Galactique ! Un super-élite chargé de protéger la paix de la galaxie !",
        speaker: "Jaco",
        source: "Jaco the Galactic Patrolman, Ch. 1",
      },
    ],
  },
  {
    id: 9018,
    age_year: 748,
    age_month: null,
    age_day: null,
    era: "jeunesse-goku",
    title: "Mort du phénix de Kame Sennin & égarement de la Tortue de mer",
    title_ja: "亀仙人の不死鳥が死に、海ガメが迷子になる",
    description:
      "Le phénix immortel élevé par Kame Sennin meurt d'une intoxication alimentaire. La même année, la Tortue de mer partie cueillir des champignons matsutake se perd dans les montagnes (ce qui mènera à sa rencontre avec Goku en 749).",
    characters_involved: ["Kame Sennin", "Umigame (Tortue de mer)"],
    source_ref: "Chōzenshū 4, p. 13 & Daizenshuu 7, p. 17",
    canon: true,
    order_idx: 10,
    seriesKey: "DB",
    canonTier: "extension",
    dateNote: "Âge 748 (Chōzenshū 4, p. 13)",
    sagaSlugs: ["pilaf"],
    arcSlugs: [],
    episodeRanges: [{ series: "DB", from: 2, to: 3 }],
    movieSlugs: [],
    branchIds: [],
    characterAges: [{ name: "Kame Sennin", age: "318 ans" }],
  },
  {
    id: 9019,
    age_year: 770,
    age_month: null,
    age_day: null,
    era: "majin-buu",
    title: "Mariage de Krilin & C-18 et naissance de Marron (771)",
    title_ja: "クリリンと18号が結婚・マーロン誕生",
    description:
      "En Âge 770, Krilin épouse C-18 et s'installe à Kame House. L'année suivante (Âge 771), leur fille Marron voit le jour.",
    characters_involved: ["Krilin", "C-18", "Marron"],
    source_ref: "Chōzenshū 4, p. 24",
    canon: true,
    order_idx: 17,
    seriesKey: "DBZ",
    canonTier: "canon_absolu",
    dateNote: "Âge 770 (mariage) & Âge 771 (naissance de Marron) — Chōzenshū 4, p. 24",
    sagaSlugs: ["great-saiyaman"],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: [],
    branchIds: [],
    characterAges: [
      { name: "Krilin", age: "34–35 ans" },
      { name: "Marron", age: "Nouveau-née (771)" },
    ],
  },
  {
    id: 9020,
    age_year: 776,
    age_month: null,
    age_day: null,
    era: "super-dieux",
    title: "Hôtel de Mr. Satan, arrivée de Tarble & défaite d'Abo et Kado",
    title_ja: "ターブル来襲・アボ＆カド撃破",
    description:
      "Deux ans après la crise Majin Buu, Mr. Satan inaugure son grand hôtel. Tarble, le jeune frère de Vegeta, arrive sur Terre pour demander de l'aide face aux survivants de l'armée de Freeza, Abo et Kado.",
    characters_involved: ["Tarble", "Vegeta", "Son Goku", "Son Goten", "Trunks", "Abo", "Kado"],
    source_ref: "Chōzenshū 4, p. 25 & OAV 2008 (Akira Toriyama)",
    canon: true,
    order_idx: 19,
    seriesKey: "DBZ",
    canonTier: "canon_supervise",
    dateNote: "Env. Âge 776 (Chōzenshū 4, p. 25)",
    sagaSlugs: ["oav2008"],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: ["yo-son-goku-return"],
    branchIds: [],
    characterAges: [
      { name: "Son Goten", age: "10 ans" },
      { name: "Trunks", age: "10 ans" },
    ],
  },
  {
    id: 9021,
    age_year: 737,
    age_month: 6,
    age_day: null,
    era: "jeunesse-goku",
    title: "Bardock : Le Père de Goku & Episode of Bardock",
    title_ja: "バーダック・たったひとりの最終決戦／エピソード オブ バーダック",
    description:
      "Lors de la destruction de la planète Vegeta par Freeza, Bardock tente seul de l'arrêter. Projeté dans le passé lointain de la planète Plant, il y affronte Chilled et s'éveille en Super Saiyan, donnant naissance à la légende redoutée par les ancêtres de Freeza.",
    characters_involved: ["Bardock", "Freeza", "Chilled", "Tora"],
    source_ref: "Chōzenshū 4, pp. 12 & 32 & TV Special 1",
    canon: true,
    order_idx: 9,
    seriesKey: "DB",
    canonTier: "extension",
    dateNote: "Âge 737 (Chōzenshū 4, pp. 12 & 32)",
    sagaSlugs: ["saga_bardock"],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: ["dragon-ball-z-special-1-tatta-hitori-no-saishuu-kessen", "episode-of-bardock"],
    branchIds: [],
    quotes: [
      {
        text: "Le père de Goku, Bardock, est emporté par l'explosion de la planète Vegeta et projeté dans un passé lointain.",
        source: "Chōzenshū 4, p. 12",
      },
    ],
  },
  {
    id: 9022,
    age_year: 761,
    age_month: 9,
    age_day: null,
    era: "saiyan-namek",
    title: "À la poursuite de Garlic (Garlic Jr.)",
    title_ja: "悟飯をさらったガーリックJr.一味と悟空が対決",
    description:
      "Avant l'arrivée de Raditz, Garlic Jr. et ses sbires enlèvent Son Gohan pour s'emparer des Dragon Balls et obtenir l'immortalité. Goku et Piccolo s'allient temporairement pour le vaincre et l'enfermer dans la Dead Zone.",
    characters_involved: ["Garlic Jr.", "Son Goku", "Piccolo", "Son Gohan"],
    source_ref: "Chōzenshū 4, p. 19 & Film DBZ 1",
    canon: true,
    order_idx: 13,
    seriesKey: "DBZ",
    canonTier: "extension",
    dateNote: "Âge 761 (avant Raditz — Chōzenshū 4, p. 19)",
    sagaSlugs: [],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: ["dead-zone"],
    branchIds: [],
    characterAges: [
      { name: "Son Goku", age: "24 ans" },
      { name: "Son Gohan", age: "4 ans" },
    ],
    quotes: [
      {
        text: "Goku affronte Garlic Jr. et sa bande qui ont enlevé Gohan.",
        source: "Chōzenshū 4, p. 19",
      },
    ],
  },
  {
    id: 9023,
    age_year: 762,
    age_month: 6,
    age_day: null,
    era: "saiyan-namek",
    title: "Films DBZ : Dr. Willow, Thalès & Lord Slug",
    title_ja: "この世で一番強いヤツ・地球まるごと超決戦・超サイヤ人だ孫悟空",
    description:
      "Dans les dimensions parallèles des films Toei : le Dr. Willow menace le monde depuis sa forteresse des glaces, Thalès plante l'Arbre Sacré (Shinseiju) sur Terre, et le Super Namek Lord Slug envahit la planète.",
    characters_involved: ["Son Goku", "Dr. Willow", "Thalès", "Lord Slug", "Piccolo"],
    source_ref: "Daizenshuu 6 & Catalogue des Œuvres",
    canon: false,
    order_idx: 14,
    seriesKey: "DBZ",
    canonTier: "non_canon",
    dateNote: "Dimension parallèle (période Saiyan / pré-Namek)",
    sagaSlugs: [],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: ["worlds-strongest", "tree-of-might", "lord-slug"],
    branchIds: [],
    quotes: [
      {
        text: "Je considère les films de cinéma comme des histoires se déroulant dans une « autre dimension » par rapport à la bande dessinée originale.",
        speaker: "Akira Toriyama",
        source: "Daizenshuu 6 — Movies & TV Specials",
      },
    ],
  },
  {
    id: 9024,
    age_year: 763,
    age_month: 9,
    age_day: null,
    era: "saiyan-namek",
    title: "Approche de l'Étoile Makyo & Retour de Garlic Jr.",
    title_ja: "魔凶星が5000年ぶりに地球に接近・ガーリックJr.復活",
    description:
      "L'Étoile Makyo se rapproche de la Terre pour la première fois en 5 000 ans, libérant Garlic Jr. qui répand le Brouillard d'Eau Noire. Gohan, Krilin et Piccolo défendent le Sanctuaire pendant l'absence de Goku.",
    characters_involved: ["Garlic Jr.", "Son Gohan", "Piccolo", "Krilin", "Kami-sama"],
    source_ref: "Chōzenshū 4, p. 21 & DBZ Ép. 108–117",
    canon: true,
    order_idx: 15,
    seriesKey: "DBZ",
    canonTier: "extension",
    dateNote: "10 sept. (Chōzenshū 4, p. 21)",
    sagaSlugs: ["retour_sur_terre"],
    arcSlugs: [],
    episodeRanges: [{ series: "DBZ", from: 108, to: 117 }],
    movieSlugs: [],
    branchIds: [],
    characterAges: [{ name: "Son Gohan", age: "6 ans" }],
  },
  {
    id: 9025,
    age_year: 764,
    age_month: 9,
    age_day: null,
    era: "cyborgs-cell",
    title: "La Revanche de Cooler & Cent mille guerriers de métal",
    title_ja: "クウラが地球に襲来し、悟空と闘う",
    description:
      "Cooler, le frère aîné de Freeza, attaque la Terre pour venger son clan et pousse Goku à déployer sa transformation en Super Saiyan. Reconstitué par le Big Gete Star, Metal Cooler assiège ensuite la Nouvelle Namek.",
    characters_involved: ["Cooler", "Metal Cooler", "Son Goku", "Vegeta", "Son Gohan"],
    source_ref: "Chōzenshū 4, p. 21 & Daizenshuu 6",
    canon: true,
    order_idx: 16,
    seriesKey: "DBZ",
    canonTier: "extension",
    dateNote: "Âge 764 (Chōzenshū 4, p. 21)",
    sagaSlugs: [],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: ["coolers-revenge", "return-of-cooler"],
    branchIds: [],
    characterAges: [
      { name: "Son Goku", age: "27 ans" },
      { name: "Son Gohan", age: "7 ans" },
    ],
    quotes: [
      {
        text: "Cooler envahit la Terre et affronte Son Goku.",
        source: "Chōzenshū 4, p. 21",
      },
    ],
  },
  {
    id: 9026,
    age_year: 767,
    age_month: 5,
    age_day: 17,
    era: "cyborgs-cell",
    title: "Films DBZ : L'Offensive des cyborgs (C-13), Broly & Hatchiyack",
    title_ja: "極限バトル!!三大超サイヤ人・燃えつきろ!!熱戦・烈戦・超激戦",
    description:
      "Avant le Cell Game : C-13, C-14 et C-15 affrontent les trois Super Saiyans ; Broly, le Super Saiyan Légendaire, déchaîne sa fureur sur la Nouvelle Planète Vegeta ; et le Dr. Raichi lance Hatchiyack (Chōzenshū 4, p. 11).",
    characters_involved: ["C-13", "Broly", "Hatchiyack", "Son Goku", "Vegeta", "Trunks"],
    source_ref: "Daizenshuu 6, Chōzenshū 4 p. 11 & Catalogue des Œuvres",
    canon: false,
    order_idx: 17,
    seriesKey: "DBZ",
    canonTier: "non_canon",
    dateNote: "Avant les Cell Games (mai 767)",
    sagaSlugs: [],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: [
      "super-android-13",
      "broly-legendary-ssj",
      "plan-to-eradicate-saiyans",
      "plan-to-eradicate-super-saiyans",
    ],
    branchIds: [],
    quotes: [
      {
        text: "Ces films (C-13, Broly) ne figurent pas dans la frise chronologique du Chōzenshū 4 et se situent dans une autre dimension par rapport à l'histoire principale.",
        speaker: "Akira Toriyama (Daizenshuu 6)",
        source: "Daizenshuu 6 — Movies & TV Specials",
      },
    ],
  },
  {
    id: 9027,
    age_year: 767,
    age_month: 6,
    age_day: null,
    era: "cyborgs-cell",
    title: "Les Mercenaires de l'espace (Bojack) & Tournoi de l'Au-delà",
    title_ja: "銀河ギリギリ!!ぶっちぎりの凄い奴・あの世一武道会",
    description:
      "Après la défaite de Cell, le sceau retenant Bojack et ses mercenaires se brise à la mort de Maître Kaiō : Gohan SSJ2 défend la Terre. Dans l'Au-delà, Goku rencontre le Grand Kaiō et affronte Paikuhan en finale du tournoi.",
    characters_involved: ["Bojack", "Son Gohan", "Paikuhan", "Son Goku", "Grand Kaiō"],
    source_ref: "Chōzenshū 4, p. 23, Daizenshuu 6 & DBZ Ép. 195–199",
    canon: true,
    order_idx: 17,
    seriesKey: "DBZ",
    canonTier: "extension",
    dateNote: "Mai–Juin 767 (Chōzenshū 4, p. 23)",
    sagaSlugs: ["cell"],
    arcSlugs: [],
    episodeRanges: [{ series: "DBZ", from: 195, to: 199 }],
    movieSlugs: ["bojack-unbound"],
    branchIds: [],
    characterAges: [{ name: "Son Gohan", age: "10 ans" }],
  },
  {
    id: 9028,
    age_year: 774,
    age_month: 4,
    age_day: 20,
    era: "majin-buu",
    title: "Films DBZ : Retour de Broly, Bio-Broly, Janemba & Hildegarn",
    title_ja: "危険なふたり!超戦士はねむれない・復活のフュージョン!!・龍拳爆発!!",
    description:
      "Période Majin Buu : Broly ressurgit sur Terre (Kaméhaméha Familial), Bio-Broly est créé sur l'île de Jaguar, Janemba menace l'Au-delà (naissance de Gogeta), et Tapion scelle le monstre Hildegarn grâce au Ryūken de Goku.",
    characters_involved: ["Broly", "Janemba", "Gogeta", "Tapion", "Hildegarn", "Son Gohan"],
    source_ref: "Daizenshuu 6 & Catalogue des Œuvres",
    canon: false,
    order_idx: 18,
    seriesKey: "DBZ",
    canonTier: "non_canon",
    dateNote: "Ère Majin Buu (Âge 774)",
    sagaSlugs: ["buu"],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: ["broly-second-coming", "bio-broly", "fusion-reborn", "wrath-of-dragon"],
    branchIds: [],
    quotes: [
      {
        text: "Les films de l'ère Majin Buu (Retour de Broly, Bio-Broly, Fusions, L'Attaque du dragon) appartiennent à une dimension parallèle selon Akira Toriyama.",
        speaker: "Akira Toriyama (Daizenshuu 6)",
        source: "Daizenshuu 6 — Movies & TV Specials",
      },
    ],
  },
  {
    id: 9029,
    age_year: 785,
    age_month: null,
    age_day: null,
    era: "fin-manga",
    title: "Trunks devient président de Capsule Corporation",
    title_ja: "トランクスがカプセルコーポレーション社長に就任",
    description:
      "Entre l'Âge 784 et l'Âge 788, Trunks succède à sa mère Bulma à la présidence de Capsule Corporation, tandis que Bulma prend la fonction de présidente du conseil.",
    characters_involved: ["Trunks", "Bulma"],
    source_ref: "Chōzenshū 4, p. 25",
    canon: true,
    order_idx: 25,
    seriesKey: "EndOfZ",
    canonTier: "extension",
    dateNote: "Âge 784–788 (Chōzenshū 4, p. 25)",
    sagaSlugs: [],
    arcSlugs: [],
    episodeRanges: [],
    movieSlugs: [],
    branchIds: [],
    characterAges: [
      { name: "Trunks", age: "19–22 ans" },
      { name: "Bulma", age: "52–55 ans" },
    ],
  },
];

function inferSeriesFromEvent(ev: TimelineEvent): SeriesKey {
  if (ev.age_year <= 736) return "origins";
  if (ev.age_year <= 757) return "DB";
  if (ev.age_year <= 774) return "DBZ";
  if (ev.age_year === 775) return "Daima";
  if (ev.age_year >= 778 && ev.age_year <= 783) return "DBS";
  if (ev.age_year === 784) return "EndOfZ";
  return "GT";
}

function matchMediaForEvent(
  mediaItems: TimelineItem[],
  episodeRanges: EpisodeHint[],
  movieSlugs: string[],
): TimelineItem[] {
  if (episodeRanges.length === 0 && movieSlugs.length === 0) return [];
  const matches: TimelineItem[] = [];
  const seen = new Set<string>();
  for (const item of mediaItems) {
    if (item.kind === "episode" && item.number != null) {
      const s = item.series.toUpperCase();
      const hit = episodeRanges.some(
        (r) =>
          (s === r.series.toUpperCase() || (r.series === "DAIMA" && s.includes("DAIMA"))) &&
          item.number! >= r.from &&
          item.number! <= r.to,
      );
      if (hit) {
        const key = `${item.kind}:${item.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          matches.push(item);
        }
      }
    } else if (item.kind === "movie" && movieSlugs.some((slug) => item.href.includes(slug))) {
      const key = `${item.kind}:${item.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        matches.push(item);
      }
    }
  }
  return matches;
}

/**
 * Merges live DB timeline events with Chōzenshū 4 / Daizenshuu 7 metadata,
 * supplemental milestones, sagas, arcs, and episodes/movies, sorted strictly
 * by (age_year, age_month, age_day, order_idx).
 */
export function buildEnrichedTimeline(
  dbEvents: TimelineEvent[],
  mediaItems: TimelineItem[],
  sagas: TimelineAtlas["sagas"],
  arcs: TimelineAtlas["arcs"],
): EnrichedTimelineEvent[] {
  const sagaBySlug = new Map(sagas.map((s) => [s.slug, s]));
  const arcBySlug = new Map(arcs.map((a) => [a.slug, a]));

  const resolveRefs = (
    sagaSlugs: string[],
    arcSlugs: string[],
    episodeRanges: EpisodeHint[],
    movieSlugs: string[],
  ) => ({
    resolvedSagas: sagaSlugs
      .map((slug) => sagaBySlug.get(slug))
      .filter((s): s is TimelineAtlas["sagas"][number] => Boolean(s)),
    resolvedArcs: arcSlugs
      .map((slug) => arcBySlug.get(slug))
      .filter((a): a is TimelineAtlas["arcs"][number] => Boolean(a)),
    resolvedMedia: matchMediaForEvent(mediaItems, episodeRanges, movieSlugs),
  });

  const enriched: EnrichedTimelineEvent[] = dbEvents.map((ev) => {
    const meta = DB_EVENT_OVERRIDES[ev.id];
    const ageMonth = ev.age_month ?? meta?.age_month ?? null;
    const ageDay = ev.age_day ?? meta?.age_day ?? null;
    const sagaSlugs = meta?.sagaSlugs ?? [];
    const arcSlugs = meta?.arcSlugs ?? [];
    const episodeRanges = meta?.episodeRanges ?? [];
    const movieSlugs = meta?.movieSlugs ?? [];
    const seriesKey = meta?.seriesKey ?? inferSeriesFromEvent(ev);
    const canonTier: CanonTier = meta?.canonTier ?? (ev.canon ? "canon_absolu" : "non_canon");

    return {
      ...ev,
      age_month: ageMonth,
      age_day: ageDay,
      source_ref: meta?.source_ref ?? ev.source_ref,
      seriesKey,
      canonTier,
      dateNote: meta?.dateNote,
      sagaSlugs,
      arcSlugs,
      episodeRanges,
      movieSlugs,
      mangaRef: meta?.mangaRef,
      branchIds: meta?.branchIds ?? [],
      characterAges: meta?.characterAges ?? [],
      quotes: meta?.quotes ?? [],
      ...resolveRefs(sagaSlugs, arcSlugs, episodeRanges, movieSlugs),
    };
  });

  // Add supplemental milestones if not already present (check by year + approximate title)
  for (const sup of SUPPLEMENTAL_EVENTS) {
    const exists = enriched.some(
      (e) =>
        e.age_year === sup.age_year &&
        (e.id === sup.id ||
          e.title.toLowerCase().slice(0, 14) === sup.title.toLowerCase().slice(0, 14)),
    );
    if (!exists) {
      enriched.push({
        characterAges: [],
        quotes: [],
        ...sup,
        ...resolveRefs(sup.sagaSlugs, sup.arcSlugs, sup.episodeRanges, sup.movieSlugs),
      });
    }
  }

  // Deduplicate / merge events that share the exact same (age_year, age_month, age_day)
  // AND similar title or same era+year+month when one is a subset of the other.
  const merged: EnrichedTimelineEvent[] = [];
  for (const ev of enriched) {
    const existing = merged.find((m) => {
      if (m.age_year !== ev.age_year) return false;
      const sameExactDate =
        m.age_month != null &&
        ev.age_month != null &&
        m.age_month === ev.age_month &&
        m.age_day === ev.age_day;
      const sameTitlePrefix =
        m.title.toLowerCase().slice(0, 18) === ev.title.toLowerCase().slice(0, 18);
      return (
        sameTitlePrefix || (sameExactDate && m.seriesKey === ev.seriesKey && m.title === ev.title)
      );
    });
    if (existing) {
      // Merge sagas, arcs, media, characters, and branchIds into the existing event
      const sagaIds = new Set(existing.resolvedSagas.map((s) => s.id));
      for (const s of ev.resolvedSagas) {
        if (!sagaIds.has(s.id)) existing.resolvedSagas.push(s);
      }
      const arcIds = new Set(existing.resolvedArcs.map((a) => a.id));
      for (const a of ev.resolvedArcs) {
        if (!arcIds.has(a.id)) existing.resolvedArcs.push(a);
      }
      const mediaKeys = new Set(existing.resolvedMedia.map((m) => `${m.kind}:${m.id}`));
      for (const m of ev.resolvedMedia) {
        if (!mediaKeys.has(`${m.kind}:${m.id}`)) existing.resolvedMedia.push(m);
      }
      const branchSet = new Set([...existing.branchIds, ...ev.branchIds]);
      existing.branchIds = [...branchSet];
      if (!existing.description.includes(ev.description) && ev.description.length > 10) {
        existing.description = `${existing.description}\n\n${ev.description}`;
      }
    } else {
      merged.push(ev);
    }
  }

  // Strict chronological sort: Year -> Month (known months first, null at end of year) -> Day -> order_idx
  merged.sort((a, b) => {
    if (a.age_year !== b.age_year) return a.age_year - b.age_year;
    const ma = a.age_month ?? 99;
    const mb = b.age_month ?? 99;
    if (ma !== mb) return ma - mb;
    const da = a.age_day ?? 99;
    const db = b.age_day ?? 99;
    if (da !== db) return da - db;
    return a.order_idx - b.order_idx;
  });

  return merged;
}

export interface SourceLink {
  label: string;
  href: string;
}

/**
 * Resolves clickable databook / manga links from a `source_ref` string.
 */
export function resolveSourceLinks(sourceRef?: string | null): SourceLink[] {
  if (!sourceRef) return [];
  const links: SourceLink[] = [];
  const seen = new Set<string>();
  const add = (label: string, href: string) => {
    if (!seen.has(href)) {
      seen.add(href);
      links.push({ label, href });
    }
  };
  if (/Chōzenshū 4|Chozenshuu? 4/i.test(sourceRef)) {
    add("Chōzenshū 4", "/wiki/databooks/19");
  }
  if (/Daizenshuu 7/i.test(sourceRef)) {
    add("Daizenshuu 7", "/wiki/databooks/4");
  }
  if (/Daizenshuu 6/i.test(sourceRef)) {
    add("Daizenshuu 6", "/wiki/databooks/12");
  }
  if (/GT Perfect File Vol\.?\s*1/i.test(sourceRef)) {
    add("GT Perfect File Vol. 1", "/wiki/databooks/20");
  }
  if (/GT Perfect File Vol\.?\s*2/i.test(sourceRef)) {
    add("GT Perfect File Vol. 2", "/wiki/databooks/21");
  }
  if (/Manga|Dragon Ball Minus|Jaco/i.test(sourceRef)) {
    add("Manga", "/wiki/manga");
  }
  return links;
}

const MONTH_NAMES_FR = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

const MONTH_NAMES_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatAgeDate(
  year: number,
  month: number | null | undefined,
  day: number | null | undefined,
  locale: string,
  ageLabel: string,
): string {
  const yearStr =
    year <= -1000000
      ? `${ageLabel} -${Math.abs(Math.round(year / 1000000))}M`
      : year < 0
        ? `${ageLabel} -${Math.abs(year)}`
        : `${ageLabel} ${year}`;

  if (!month || month < 1 || month > 12) return yearStr;

  if (locale === "ja") {
    return day ? `${yearStr} · ${month}月${day}日` : `${yearStr} · ${month}月`;
  }
  if (locale === "en") {
    const mName = MONTH_NAMES_EN[month - 1];
    return day ? `${yearStr} · ${mName} ${day}` : `${yearStr} · ${mName}`;
  }
  const mName = MONTH_NAMES_FR[month - 1];
  return day ? `${yearStr} · ${day} ${mName}` : `${yearStr} · ${mName}`;
}
