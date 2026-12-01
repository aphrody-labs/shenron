// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { sql } from "drizzle-orm";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import {
  ShenronCanonEngineMount,
  type UniverseCounts,
  type UniverseFighter,
  type UniverseMap,
} from "@/components/games/ShenronCanonEngineMount";
import { db } from "@/lib/db";
import { dbUniverse } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Arène Dragon Ball — Univers, Combats & Cartes",
  description:
    "Explore tout l'univers Dragon Ball (personnages, lieux, sagas, épisodes, tomes) dans le moteur de combat Shenron.",
  ...ogMeta({
    title: "Arène Dragon Ball — DBFR",
    description: "Combats et exploration interactive de l'univers Dragon Ball.",
    canonical: "/games",
  }),
};

interface RawCharRow {
  id?: number;
  slug?: string;
  name?: string;
  name_ja?: string | null;
  race?: string | null;
  image?: string | null;
}

function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (
    result &&
    typeof result === "object" &&
    "rows" in result &&
    Array.isArray((result as { rows: unknown }).rows)
  ) {
    return (result as { rows: T[] }).rows;
  }
  return [];
}

export default async function GamesPage() {
  // Sequential Hyperdrive-safe queries
  const countsData = await dbUniverse.counts().catch(() => null);
  const rawCharRes = await db
    .execute(sql`
      SELECT id, slug, name, name_ja, race, image
      FROM bot.db_characters
      WHERE visible = true AND image IS NOT NULL AND image <> ''
      ORDER BY id ASC
      LIMIT 60
    `)
    .catch(() => []);

  const locationsData = await dbUniverse.locations().catch(() => []);
  const sagasData = await dbUniverse.sagas().catch(() => null);
  const episodesData = await dbUniverse.episodes(undefined, 40, 0).catch(() => null);
  const mangaDbData = await dbUniverse.mangaVolumes("DB").catch(() => null);

  const fighters: UniverseFighter[] = rowsOf<RawCharRow>(rawCharRes)
    .filter((c) => Boolean(c.image && c.image.trim()))
    .map((c) => ({
      id: Number(c.id ?? 0),
      slug: String(c.slug ?? c.id ?? ""),
      name: String(c.name ?? "Guerrier"),
      nameJa: c.name_ja ?? null,
      race: c.race ?? null,
      image: String(c.image ?? ""),
    }));

  const maps: UniverseMap[] = [
    ...(locationsData ?? [])
      .filter((l) => Boolean(l.image))
      .slice(0, 24)
      .map((l) => ({
        id: `loc-${l.id}`,
        name: l.name,
        kind: "location" as const,
        subtitle: l.realm_type ?? "Lieu",
        image: l.image!,
        href: `/wiki/locations/${l.slug}`,
      })),
    ...(sagasData?.sagas ?? [])
      .filter((s) => Boolean(s.image))
      .map((s) => ({
        id: `saga-${s.id}`,
        name: s.name,
        kind: "saga" as const,
        subtitle: s.series ?? "Saga",
        image: s.image!,
        href: `/wiki/sagas/${s.slug}`,
      })),
    ...(episodesData?.episodes ?? [])
      .filter((e) => Boolean(e.image))
      .map((e) => ({
        id: `ep-${e.id}`,
        name: e.title,
        kind: "episode" as const,
        subtitle: `${e.series} #${e.number_in_series ?? e.id}`,
        image: e.image!,
        href: `/tv/watch/${e.id}`,
      })),
    ...(mangaDbData?.volumes ?? [])
      .filter((v) => Boolean(v.cover))
      .slice(0, 24)
      .map((v) => ({
        id: `vol-${v.id}`,
        name: v.title || `Tome ${v.volume_number ?? v.id}`,
        kind: "manga" as const,
        subtitle: `Manga ${v.series} · T.${v.volume_number ?? v.id}`,
        image: v.cover!,
        href: `/wiki/manga`,
      })),
  ];

  const counts: UniverseCounts = {
    characters: countsData?.characters ?? fighters.length,
    episodes: countsData?.episodes ?? 0,
    mangaVolumes: countsData?.mangaVolumes ?? 0,
    sagas: countsData?.sagas ?? 0,
    locations: countsData?.locations ?? 0,
    battles: countsData?.battles ?? 0,
  };

  return (
    <PageShell rhythm="tight">
      <ShenronCanonEngineMount fighters={fighters} maps={maps} counts={counts} />
    </PageShell>
  );
}
