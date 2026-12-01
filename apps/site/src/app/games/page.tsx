// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { sql } from "drizzle-orm";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import {
  DragonBallArenaGame,
  type ArenaFighter,
  type ArenaStage,
} from "@/components/games/DragonBallArenaGame";
import { db } from "@/lib/db";
import { dbUniverse } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Tenkaichi Arena — Jeu Dragon Ball",
  description:
    "Affrontez les guerriers de l'encyclopédie Dragon Ball en Duel 1v1, Tournoi Tenkaichi, Entraînement et Arène WebGPU 3D avec les vraies données et arènes DBFR.",
  ...ogMeta({
    title: "Tenkaichi Arena — Dragon Ball — DBFR",
    description:
      "Duel 1v1, Tournoi Tenkaichi et Arène WebGPU alimentés par les personnages, techniques et arènes Dragon Ball.",
    canonical: "/games",
  }),
};

function toCdnUrl(url: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\/tv\.dragonballfr\.com\/assets\//i.test(trimmed)) {
    return trimmed.replace(
      /^https?:\/\/tv\.dragonballfr\.com\/assets\//i,
      "https://cdn.dragonballfr.com/assets/",
    );
  }
  if (trimmed.startsWith("/assets/")) return `https://cdn.dragonballfr.com${trimmed}`;
  return trimmed;
}

interface RawChar {
  slug?: string;
  name?: string | null;
  race?: string | null;
  ki?: string | null;
  image?: string | null;
}

interface RawTech {
  name?: string | null;
}

interface RawTransform {
  name?: string | null;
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

const AURA_PALETTE = ["#fe8648", "#38bdf8", "#a855f7", "#facc15", "#ef4444", "#22c55e"] as const;

export default async function GamesPage() {
  // Sequential DB queries on Hyperdrive transaction pooler (never Promise.all of db.execute on one client).
  const rawChars = await db
    .execute(sql`
      SELECT slug, name, race, ki, image FROM bot.db_characters
      WHERE visible = true AND image IS NOT NULL AND image <> ''
      ORDER BY id ASC LIMIT 64
    `)
    .catch(() => []);
  const rawTechs = await db
    .execute(sql`
      SELECT name FROM bot.db_techniques
      WHERE visible = true AND name IS NOT NULL AND name <> ''
      ORDER BY id ASC LIMIT 40
    `)
    .catch(() => []);
  const rawTransforms = await db
    .execute(sql`
      SELECT name FROM bot.db_transformations
      WHERE visible = true AND name IS NOT NULL AND name <> ''
      ORDER BY id ASC LIMIT 16
    `)
    .catch(() => []);

  const locations =
    typeof dbUniverse.locations === "function" ? await dbUniverse.locations().catch(() => []) : [];
  const sagas =
    typeof dbUniverse.sagas === "function" ? await dbUniverse.sagas().catch(() => null) : null;

  const techniques = rowsOf<RawTech>(rawTechs)
    .map((t) => String(t.name ?? "").trim())
    .filter(Boolean);
  const defaultTransforms = rowsOf<RawTransform>(rawTransforms)
    .map((t) => String(t.name ?? "").trim())
    .filter(Boolean);

  const fallbackUltimates = [
    "Kamehameha",
    "Final Flash",
    "Makankosappo",
    "Genkidama",
    "Death Ball",
    "Hakai",
  ];
  const transformPool =
    defaultTransforms.length >= 3
      ? defaultTransforms.slice(0, 6)
      : [
          "Super Saiyan",
          "Super Saiyan 2",
          "Super Saiyan God",
          "Super Saiyan Blue",
          "Ultra Instinct",
        ];

  const fighters: ArenaFighter[] = rowsOf<RawChar>(rawChars)
    .filter((c) => Boolean(c.image && c.name))
    .map((c, idx) => {
      const kiRaw = String(c.ki ?? "").trim();
      const digits = kiRaw.replace(/[^0-9]/g, "");
      const power = digits ? Math.min(100, Math.max(15, digits.length * 10)) : 45 + (idx % 35);
      return {
        id: String(c.slug ?? idx),
        name: String(c.name ?? `Combattant ${idx + 1}`),
        race: String(c.race ?? "Guerrier"),
        ki: kiRaw || "Inconnu",
        power,
        image: toCdnUrl(String(c.image)),
        auraHex: AURA_PALETTE[idx % AURA_PALETTE.length]!,
        ultimate:
          techniques[idx % Math.max(1, techniques.length)] ??
          fallbackUltimates[idx % fallbackUltimates.length]!,
        transformations: transformPool.slice(0, 4),
      };
    });

  const stages: ArenaStage[] = [
    ...(locations ?? [])
      .filter((l) => Boolean(l.image))
      .slice(0, 14)
      .map((l) => ({
        id: l.slug,
        name: l.name,
        subtitle: "Lieu canonique",
        image: toCdnUrl(l.image!),
      })),
    ...(sagas?.sagas ?? [])
      .filter((s) => Boolean(s.image))
      .slice(0, 14)
      .map((s) => ({
        id: s.slug,
        name: s.name,
        subtitle: s.series ?? "Saga Dragon Ball",
        image: toCdnUrl(s.image!),
      })),
  ];

  const gpuManifest = {
    stages: stages.slice(0, 16).map((s) => ({ id: s.id, textureUrl: s.image })),
    fighters: fighters.slice(0, 24).map((f, idx) => ({
      id: f.id,
      textureUrl: f.image,
      auraRgb: (idx % 2 === 0 ? [1.0, 0.65, 0.1] : [0.75, 0.3, 1.0]) as [number, number, number],
    })),
    arenaWsUrl: "/arena-ws",
  };

  return (
    <PageShell rhythm="tight">
      <DragonBallArenaGame
        fighters={fighters}
        stages={stages}
        techniques={techniques}
        gpuManifest={gpuManifest}
      />
    </PageShell>
  );
}
