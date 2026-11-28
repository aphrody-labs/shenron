// SPDX-License-Identifier: Apache-2.0
/**
 * Complete encyclopedic battle & tournament enrichment across every Dragon Ball saga and arc
 * (DB, DBZ, Daima, DBS, DBS Manga, DBS Movies, OAV 2008, DBGT, SDBH / Xenoverse).
 * Merged cleanly with PostgreSQL `db_battles` and `db_tournaments` without duplicating existing slugs.
 */
import type { Battle, Saga } from "@/lib/db-universe";
import type { TournamentItem } from "@/components/wiki/NarrativeEventsExplorer";
import { CLASSIC_SUPPLEMENTAL_BATTLES, type SupplementalBattleSeed } from "./sagas-battles-classic";
import { MODERN_SUPPLEMENTAL_BATTLES } from "./sagas-battles-modern";

export interface ArcRefLite {
  id: number;
  slug: string;
  name: string;
  saga_slug: string | null;
}

const SUPPLEMENTAL_BATTLES: SupplementalBattleSeed[] = [
  ...CLASSIC_SUPPLEMENTAL_BATTLES,
  ...MODERN_SUPPLEMENTAL_BATTLES,
];

const SUPPLEMENTAL_TOURNAMENTS: TournamentItem[] = [
  {
    id: 10001,
    slug: "tournoi-au-dela-anoyoichi",
    name: "Tournoi de l'Au-delà (Ano-yo-ichi Budōkai)",
    name_ja: "あの世一武道会",
    tournament_type: "DBZ (Anime)",
    saga: "great-saiyaman",
    location: "Planète du Grand Kaïō",
    winner_name: "Son Goku (ex-aequo technique avec Paikuhan)",
    runner_up_name: "Paikuhan",
    rules_summary:
      "Affrontement entre les meilleurs combattants défunts des quatre galaxies (Nord, Sud, Est, Ouest). Le vainqueur remporte une leçon privée du Grand Kaïō.",
    participants_count: 16,
    canon: false,
  },
  {
    id: 10002,
    slug: "25e-tenkaichi-budokai-junior",
    name: "25e Tenkaichi Budōkai — Division Junior",
    name_ja: "第25回天下一武道会・少年の部",
    tournament_type: "DBZ",
    saga: "great-saiyaman",
    location: "Île Papaya — Arène du Tenkaichi Budōkai",
    winner_name: "Trunks",
    runner_up_name: "Son Goten",
    rules_summary:
      "Nouvelle catégorie réservée aux enfants de 15 ans et moins. Finale disputée entre Trunks et Son Goten à coups de Super Saiyan.",
    participants_count: 16,
    canon: true,
  },
  {
    id: 10003,
    slug: "tournoi-intergalactique-gyosan-money",
    name: "Tournoi Intergalactique de Gyōsan Money (Film 9 : Bojack)",
    name_ja: "天下一大武道大会",
    tournament_type: "MOVIES",
    saga: "cell",
    location: "Île privée de Gyōsan Money",
    winner_name: "Son Gohan (SSJ2)",
    runner_up_name: "Bojack",
    rules_summary:
      "Compétition mondiale organisée par un milliardaire avec de faux combattants extraterrestres, détournée par l'invasion des Mercenaires de l'Espace de Bojack.",
    participants_count: 32,
    canon: false,
  },
  {
    id: 10004,
    slug: "super-tournoi-espace-temps-aeos",
    name: "Super Tournoi de l'Espace-Temps (Ultra God Mission)",
    name_ja: "超時空トーナメント",
    tournament_type: "SDBH",
    saga: "time-kaioshin",
    location: "Planète du Tournoi Espace-Temps",
    winner_name: "Son Goku & Goku Xeno",
    runner_up_name: "Aeos (Ancienne Kaïōshin du Temps)",
    rules_summary:
      "Tournoi multiversel organisé par Aeos avec les Guerriers en Noir pour décider quelles timelines méritent de survivre.",
    participants_count: 56,
    canon: false,
  },
];

/**
 * Merges database `db_battles` with the supplemental encyclopedic battle catalog,
 * resolving `saga_id` and `arc_id` dynamically from the live atlas without duplicating slugs.
 */
export function mergeEnrichedBattles(
  dbBattles: Battle[],
  sagas: Saga[],
  arcs: ArcRefLite[],
): Battle[] {
  const existingSlugs = new Set(dbBattles.map((b) => b.slug.toLowerCase()));
  const sagaBySlug = new Map(sagas.map((s) => [s.slug.toLowerCase(), s]));
  const arcBySlug = new Map(arcs.map((a) => [a.slug.toLowerCase(), a]));

  const extras: Battle[] = [];
  for (const seed of SUPPLEMENTAL_BATTLES) {
    if (existingSlugs.has(seed.slug.toLowerCase())) continue;
    const saga = sagaBySlug.get(seed.sagaSlug.toLowerCase());
    const arc = seed.arcSlug ? arcBySlug.get(seed.arcSlug.toLowerCase()) : undefined;

    extras.push({
      id: seed.id,
      slug: seed.slug,
      title: seed.title,
      title_ja: seed.title_ja,
      saga_id: saga?.id ?? null,
      arc_id: arc?.id ?? null,
      series: seed.series,
      combatants: seed.combatants,
      winner_id: null,
      winner_name: seed.winner_name,
      location: seed.location,
      manga_volume_start: seed.manga_volume_start ?? null,
      manga_volume_end: seed.manga_volume_end ?? null,
      manga_chapter_start: seed.manga_chapter_start ?? null,
      manga_chapter_end: seed.manga_chapter_end ?? null,
      episode_start: seed.episode_start ?? null,
      episode_end: seed.episode_end ?? null,
      techniques_used: seed.techniques_used,
      climax_summary: seed.climax_summary,
      canon: seed.canon,
      impact_level: seed.impact_level,
      article: null,
    } as Battle);
  }

  return [...dbBattles, ...extras];
}

/**
 * Merges database `db_tournaments` with supplemental canonical/anime/SDBH tournaments
 * without duplicating existing slugs.
 */
export function mergeEnrichedTournaments(dbTournaments: TournamentItem[]): TournamentItem[] {
  const existingSlugs = new Set(dbTournaments.map((t) => t.slug.toLowerCase()));
  const extras = SUPPLEMENTAL_TOURNAMENTS.filter((t) => !existingSlugs.has(t.slug.toLowerCase()));
  return [...dbTournaments, ...extras];
}
