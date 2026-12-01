// SPDX-License-Identifier: Apache-2.0
import type { Metadata } from "next";
import { sql } from "drizzle-orm";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { ShenronWebGpuCanvas } from "@/components/games/ShenronWebGpuCanvas";
import { db } from "@/lib/db";
import { dbUniverse } from "@/lib/db-universe";
import { ogMeta } from "@/lib/og";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Dragon Ball — Arène WebGPU",
  description: "Rendu WebGPU natif, shaders WGSL et textures CDN Dragon Ball.",
  ...ogMeta({
    title: "Dragon Ball — Arène WebGPU — DBFR",
    description: "Rendu WebGPU natif et textures CDN Dragon Ball.",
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
  const rawChars = await db
    .execute(sql`
      SELECT slug, image FROM bot.db_characters
      WHERE visible = true AND image IS NOT NULL AND image <> ''
      ORDER BY id ASC LIMIT 24
    `)
    .catch(() => []);
  const locations =
    typeof dbUniverse.locations === "function" ? await dbUniverse.locations().catch(() => []) : [];
  const sagas =
    typeof dbUniverse.sagas === "function" ? await dbUniverse.sagas().catch(() => null) : null;

  const fighters = rowsOf<RawChar>(rawChars)
    .filter((c) => Boolean(c.image))
    .map((c, idx) => ({
      id: String(c.slug ?? idx),
      textureUrl: toCdnUrl(String(c.image)),
      auraRgb: (idx % 2 === 0 ? [1.0, 0.65, 0.1] : [0.75, 0.3, 1.0]) as [number, number, number],
    }));

  const stages = [
    ...(locations ?? [])
      .filter((l) => Boolean(l.image))
      .slice(0, 12)
      .map((l) => ({ id: l.slug, textureUrl: toCdnUrl(l.image!) })),
    ...(sagas?.sagas ?? [])
      .filter((s) => Boolean(s.image))
      .slice(0, 12)
      .map((s) => ({ id: s.slug, textureUrl: toCdnUrl(s.image!) })),
  ];

  return (
    <PageShell rhythm="tight">
      <ShenronWebGpuCanvas manifest={{ stages, fighters, arenaWsUrl: "/arena-ws" }} />
    </PageShell>
  );
}
