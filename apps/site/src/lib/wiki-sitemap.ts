import {
  CHARACTER_DUPLICATE_REDIRECTS,
  TRANSFORMATION_DUPLICATE_REDIRECTS,
  TRANSFORMATION_SLUG_ALIASES,
  formatCharacterSlug,
  formatTransformationSlug,
  resolveTransformationParam,
} from "@/lib/wiki-slugs";

type CharacterIdentity = {
  id: number;
  name: string;
  nameRomaji?: string | null;
  nameJa?: string | null;
};

type TransformationIdentity = {
  id: number;
  name: string;
};

/** Sitemap URLs must use canonical character records, never redirected duplicate IDs. */
export function canonicalCharacterSitemapRows<T extends CharacterIdentity>(
  rows: readonly T[],
): T[] {
  const slugs = new Set<string>();
  return rows.filter((row) => {
    if (CHARACTER_DUPLICATE_REDIRECTS[row.id]) return false;
    const slug = formatCharacterSlug(row);
    if (slugs.has(slug)) return false;
    slugs.add(slug);
    return true;
  });
}

/**
 * Sitemap URLs must use canonical transformation records, never redirected
 * duplicate IDs or aliased slugs from `TRANSFORMATION_SLUG_ALIASES`.
 */
export function canonicalTransformationSitemapRows<T extends TransformationIdentity>(
  rows: readonly T[],
): T[] {
  const slugs = new Set<string>();
  return rows.filter((row) => {
    if (TRANSFORMATION_DUPLICATE_REDIRECTS[row.id]) return false;
    const slug = formatTransformationSlug(row);
    const aliasTarget = TRANSFORMATION_SLUG_ALIASES[slug];
    if (aliasTarget && aliasTarget !== slug) return false;
    if (resolveTransformationParam(slug).isAlias) return false;
    if (slugs.has(slug)) return false;
    slugs.add(slug);
    return true;
  });
}

/**
 * Sitemap tuples for slug-addressed detail pages. Rows with an empty or
 * non-string slug are dropped and each slug is emitted once, in input order.
 */
export function slugSitemapPaths(
  prefix: string,
  rows: readonly { slug: unknown }[],
): Array<[string, number, undefined]> {
  const base = prefix.replace(/\/+$/, "");
  const seen = new Set<string>();
  const out: Array<[string, number, undefined]> = [];
  for (const { slug } of rows) {
    if (typeof slug !== "string" || slug.trim() === "" || seen.has(slug)) continue;
    seen.add(slug);
    out.push([`${base}/${slug}`, 0.5, undefined]);
  }
  return out;
}
