// Keep the index loader scoped to the catalogue, not streamed detail routes.
// SPDX-License-Identifier: Apache-2.0

import { getShenronCharacterCards } from "@/lib/shenron";
import { dbUniverse } from "@/lib/db-universe";
import { WikiIndexPage } from "@/components/wiki/WikiIndexPage";
import { pageHero } from "@/lib/banner-config";
import { formatTransformationSlug } from "@/lib/wiki-slugs";
import { ogMeta } from "@/lib/og";
import type { Metadata } from "next";
import { TransformationTreesView } from "@/components/wiki/TransformationTreesView";
import {
  TransformationsCatalogueClient,
  type TransformationCatalogueItem,
} from "@/components/wiki/TransformationsCatalogueClient";
import {
  classifyTransformation,
  formatTransformationDisplayName,
  getTransformationSupplement,
} from "@/lib/transformations-lore";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Transformations & Formes Dragon Ball",
  description:
    "Toutes les transformations et formes de l'univers Dragon Ball : grades du Super Saiyan (Dankai 1 à 4), formes divines, Ultra Instinct, formes géante et rapetissée.",
  ...ogMeta({
    title: "Transformations & Formes Dragon Ball — DBFR",
    description:
      "Toutes les transformations et formes de l'univers Dragon Ball : grades du Super Saiyan, formes divines, Ultra Instinct, formes géante et rapetissée.",
    canonical: "/wiki/transformations",
    type: "website",
  }),
};

// Normalise un nom de transformation pour le regroupement (sans accents/casse).
function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

type Member = { id: number; slug: string; name: string; image: string | null };
type Group = {
  name: string;
  image: string | null;
  ki: string | null;
  members: Member[];
  ficheId: number | null;
  ficheSlug: string | null;
};

export default async function TransformationsPage() {
  const [data, characters] = await Promise.all([
    dbUniverse.transformations(),
    getShenronCharacterCards(),
  ]);
  const transformations = data?.transformations ?? [];
  const charById = new Map(characters.map((c) => [c.id, c]));

  const groups = new Map<string, Group>();
  for (const t of transformations) {
    const key = norm(t.name);
    if (!key) continue;
    const char = charById.get(t.character_id);
    let g = groups.get(key);
    if (!g) {
      g = { name: t.name, image: t.image, ki: t.ki, members: [], ficheId: null, ficheSlug: null };
      groups.set(key, g);
    }
    if (!g.image && t.image) g.image = t.image;
    if (!g.ki && t.ki) g.ki = t.ki;
    if (!g.ficheId && t.a_article) {
      g.ficheId = t.id;
      g.ficheSlug = formatTransformationSlug(t);
    }
    if (char && !g.members.some((m) => m.id === char.id))
      g.members.push({ id: char.id, slug: char.slug, name: char.name, image: char.image });
  }

  const list: TransformationCatalogueItem[] = [...groups.values()]
    .toSorted((a, b) => b.members.length - a.members.length || a.name.localeCompare(b.name))
    .map((g) => {
      const displayName = formatTransformationDisplayName(g.name);
      const { canon, family } = classifyTransformation(g.name);
      const href = g.ficheSlug
        ? `/wiki/transformations/${g.ficheSlug}`
        : g.ficheId
          ? `/wiki/transformations/${g.ficheId}`
          : g.members[0]
            ? `/wiki/characters/${g.members[0].slug}`
            : `/wiki/search?q=${encodeURIComponent(displayName)}`;
      return {
        key: g.name,
        name: g.name,
        displayName,
        image: g.image ?? null,
        ki: g.ki,
        href,
        canon,
        family,
        hasGradesOrVariants: getTransformationSupplement(g.name) !== null,
        members: g.members,
      };
    });

  return (
    <WikiIndexPage
      eyebrow="Encyclopédie"
      title="Transformations & Formes"
      lead={`${list.length} transformations et formes répertoriées — grades du Super Saiyan, formes divines, Ultra Instinct, formes géante et rapetissée.`}
      image={await pageHero("transformations")}
      imageAlt="Transformations & Formes Dragon Ball"
      crumbs={[{ label: "Transformations & Formes" }]}
      category="transformations"
      contributeKey="kit.contribute.what.transformation"
    >
      <div>
        <TransformationTreesView />
      </div>

      <TransformationsCatalogueClient items={list} />
    </WikiIndexPage>
  );
}
