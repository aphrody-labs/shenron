// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { and, asc, eq, like, or, sql } from "drizzle-orm";
import { escapeLike } from "@aphrody/shenron-db/repos/wiki";
import { db } from "@/lib/db";
import { botCharacters } from "@/db/bot-schema";
import { assetUrl } from "@/lib/db-universe";
import {
  formatCharacterSlug,
  resolveCharacterParam,
  findCharacterByCanonicalSlug,
} from "@/lib/wiki-slugs";
import {
  applyProfileCharactersMutation,
  sanitizeProfileCharacters,
  type MutateProfileCharactersResult,
  type ProfileCharacterMutationAction,
  type ProfileCharacterPick,
  type ProfileCharacterSlot,
  type ProfileCharactersPrefs,
} from "@/lib/profile-card-media";

export {
  applyProfileCharactersMutation,
  type MutateProfileCharactersResult,
  type ProfileCharacterMutationAction,
  type ProfileCharacterSlot,
};

export interface WikiCharacterSearchHit {
  id: number;
  slug: string;
  name: string;
  nameJa: string | null;
  race: string | null;
  image: string | null;
}

const FEATURED_SLUGS = [
  "son-goku",
  "vegeta",
  "son-gohan",
  "piccolo",
  "trunks-du-futur",
  "freezer",
  "cell",
  "broly",
  "krillin",
  "bulma",
  "beerus",
  "majin-boo",
  "c-18",
  "c-17",
  "bardock",
  "gogeta",
] as const;

function toRows<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (
    raw &&
    typeof raw === "object" &&
    "rows" in raw &&
    Array.isArray((raw as { rows: unknown }).rows)
  ) {
    return (raw as { rows: T[] }).rows;
  }
  return [];
}

function parsePrefsObject(raw: unknown): Record<string, unknown> {
  if (typeof raw === "string") {
    try {
      const p = JSON.parse(raw);
      return p && typeof p === "object" ? (p as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}

function resolveCharacterImage(row: {
  image?: string | null;
  portraitXv2?: string | null;
}): string | null {
  const raw = row.image?.trim() || row.portraitXv2?.trim() || "";
  if (!raw) return null;
  return assetUrl(raw);
}

/**
 * Reads the member's Top 5 favorite and Top 5 hated Dragon Ball characters
 * from `public.user_preferences`.
 *
 * Uses `clock_timestamp()` (PostgreSQL VOLATILE) so Cloudflare Hyperdrive NEVER
 * serves a stale 60s cached row during rapid multi-click Top 5 edits or SSR reloads.
 */
export async function readProfileCharacters(discordId: string): Promise<ProfileCharactersPrefs> {
  const identity = `d:${discordId}`;
  const raw = await db
    .execute(sql`
      SELECT prefs, clock_timestamp() AS _fresh
      FROM public.user_preferences
      WHERE identity = ${identity}
      LIMIT 1
    `)
    .catch(() => []);
  const rows = toRows<{ prefs?: unknown }>(raw);
  const prefs = parsePrefsObject(rows[0]?.prefs);
  return sanitizeProfileCharacters(prefs.profileCharacters);
}

/**
 * Persists `profileCharacters` atomically into `public.user_preferences` using the exact
 * camelCase columns (`id`, `identity`, `"userId"`, `prefs`, `"eventCount"`, `"updatedAt"`).
 */
async function persistProfileCharacters(
  discordId: string,
  next: ProfileCharactersPrefs,
): Promise<ProfileCharactersPrefs> {
  const normalized = sanitizeProfileCharacters(next);
  const identity = `d:${discordId}`;
  const newId = `pc_${discordId}_${Date.now().toString(36)}`;
  const patchJson = JSON.stringify({ profileCharacters: normalized });

  const raw = await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES (${newId}, ${identity}, ${discordId}, ${patchJson}::jsonb, 0, CURRENT_TIMESTAMP)
    ON CONFLICT (identity) DO UPDATE
    SET prefs = COALESCE(public.user_preferences.prefs, '{}'::jsonb) || ${patchJson}::jsonb,
        "updatedAt" = CURRENT_TIMESTAMP
    RETURNING prefs
  `);
  const rows = toRows<{ prefs?: unknown }>(raw);
  const prefs = parsePrefsObject(rows[0]?.prefs);
  return prefs.profileCharacters ? sanitizeProfileCharacters(prefs.profileCharacters) : normalized;
}

/**
 * Reads, mutates, and atomically persists the member's Top 5 favorite / Top 5 hated characters.
 */
export async function mutateProfileCharacters(
  discordId: string,
  params: {
    slot: ProfileCharacterSlot;
    action: ProfileCharacterMutationAction;
    character?: ProfileCharacterPick | null;
    slug?: string | null;
    rank?: number | null;
  },
): Promise<MutateProfileCharactersResult> {
  const current = await readProfileCharacters(discordId);
  const res = applyProfileCharactersMutation(current, params);
  if (!res.ok) return res;
  const saved = await persistProfileCharacters(discordId, res.state);
  return { ...res, state: saved };
}

/**
 * Searches visible wiki characters by French name, Japanese name, or romaji.
 * When `query` is empty, returns a curated set of iconic characters first.
 */
export async function searchWikiCharacters(
  query: string,
  limit = 18,
): Promise<WikiCharacterSearchHit[]> {
  const cleanLimit = Math.min(36, Math.max(1, Math.trunc(limit)));
  const q = query.trim();

  if (q.length > 0) {
    const pattern = `%${escapeLike(q.toLowerCase())}%`;
    const rows = await db
      .select({
        id: botCharacters.id,
        name: botCharacters.name,
        nameJa: botCharacters.nameJa,
        nameRomaji: botCharacters.nameRomaji,
        race: botCharacters.race,
        image: botCharacters.image,
        portraitXv2: botCharacters.portraitXv2,
      })
      .from(botCharacters)
      .where(
        and(
          eq(botCharacters.visible, true),
          or(
            like(sql`lower(${botCharacters.name})`, pattern),
            like(sql`lower(coalesce(${botCharacters.nameRomaji}, ''))`, pattern),
            like(sql`lower(coalesce(${botCharacters.nameJa}, ''))`, pattern),
          ),
        ),
      )
      .orderBy(asc(botCharacters.id))
      .limit(cleanLimit * 2);

    const qLower = q.toLowerCase();
    const seen = new Set<string>();
    const ranked = rows
      .map((r) => {
        const slug = formatCharacterSlug(r);
        const nameLower = r.name.toLowerCase();
        const score =
          nameLower === qLower
            ? 0
            : nameLower.startsWith(qLower)
              ? 1
              : nameLower.includes(qLower)
                ? 2
                : 3;
        return {
          score,
          hit: {
            id: r.id,
            slug,
            name: r.name,
            nameJa: r.nameJa ?? null,
            race: r.race ?? null,
            image: resolveCharacterImage(r),
          } satisfies WikiCharacterSearchHit,
        };
      })
      .toSorted((a, b) => a.score - b.score || a.hit.name.localeCompare(b.hit.name));

    const unique: WikiCharacterSearchHit[] = [];
    for (const entry of ranked) {
      if (seen.has(entry.hit.slug)) continue;
      seen.add(entry.hit.slug);
      unique.push(entry.hit);
      if (unique.length >= cleanLimit) break;
    }
    return unique;
  }

  // Empty query: fetch visible characters and hoist iconic favorites first.
  const rows = await db
    .select({
      id: botCharacters.id,
      name: botCharacters.name,
      nameJa: botCharacters.nameJa,
      nameRomaji: botCharacters.nameRomaji,
      race: botCharacters.race,
      image: botCharacters.image,
      portraitXv2: botCharacters.portraitXv2,
    })
    .from(botCharacters)
    .where(eq(botCharacters.visible, true))
    .orderBy(asc(botCharacters.id))
    .limit(240);

  const featuredOrder = new Map<string, number>(FEATURED_SLUGS.map((s, idx) => [s, idx]));
  const seen = new Set<string>();
  const hits: Array<{ order: number; hit: WikiCharacterSearchHit }> = [];
  for (const r of rows) {
    const slug = formatCharacterSlug(r);
    if (seen.has(slug)) continue;
    seen.add(slug);
    const img = resolveCharacterImage(r);
    const featuredIdx = featuredOrder.get(slug);
    hits.push({
      order: featuredIdx !== undefined ? featuredIdx : img ? 100 + r.id : 10000 + r.id,
      hit: {
        id: r.id,
        slug,
        name: r.name,
        nameJa: r.nameJa ?? null,
        race: r.race ?? null,
        image: img,
      },
    });
  }
  return hits
    .toSorted((a, b) => a.order - b.order)
    .slice(0, cleanLimit)
    .map((x) => x.hit);
}

/**
 * Resolves a character pick directly by numeric `bot.db_characters.id`.
 */
export async function findWikiCharacterById(id: number): Promise<ProfileCharacterPick | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const rows = await db
    .select({
      id: botCharacters.id,
      name: botCharacters.name,
      nameJa: botCharacters.nameJa,
      nameRomaji: botCharacters.nameRomaji,
      race: botCharacters.race,
      image: botCharacters.image,
      portraitXv2: botCharacters.portraitXv2,
    })
    .from(botCharacters)
    .where(and(eq(botCharacters.id, id), eq(botCharacters.visible, true)))
    .limit(1);
  const hit = rows[0];
  if (!hit) return null;
  return {
    slug: formatCharacterSlug(hit),
    name: hit.name,
    image: resolveCharacterImage(hit),
    race: hit.race ?? null,
  };
}

/**
 * Resolves a character pick from a wiki slug (e.g. `son-goku`, `vegeta`, `freezer`).
 */
export async function findWikiCharacterBySlug(
  rawSlug: string,
): Promise<ProfileCharacterPick | null> {
  const cleanSlug = rawSlug.trim().toLowerCase();
  if (!cleanSlug || cleanSlug.length > 120) return null;

  const resolved = resolveCharacterParam(cleanSlug);
  if (resolved?.id) {
    const byId = await findWikiCharacterById(resolved.id);
    if (byId) return byId;
  }

  // Fallback scan by canonical slug for non-hardcoded characters
  const token = cleanSlug.split("-")[0] ?? "";
  const candidates = await db
    .select({
      id: botCharacters.id,
      name: botCharacters.name,
      nameJa: botCharacters.nameJa,
      nameRomaji: botCharacters.nameRomaji,
      race: botCharacters.race,
      image: botCharacters.image,
      portraitXv2: botCharacters.portraitXv2,
    })
    .from(botCharacters)
    .where(
      token.length >= 2
        ? and(
            eq(botCharacters.visible, true),
            or(
              like(sql`lower(${botCharacters.name})`, `%${escapeLike(token)}%`),
              like(sql`lower(coalesce(${botCharacters.nameRomaji}, ''))`, `%${escapeLike(token)}%`),
            ),
          )
        : eq(botCharacters.visible, true),
    )
    .limit(400);

  let match = findCharacterByCanonicalSlug(candidates, cleanSlug);
  if (!match && token.length >= 2) {
    const all = await db
      .select({
        id: botCharacters.id,
        name: botCharacters.name,
        nameJa: botCharacters.nameJa,
        nameRomaji: botCharacters.nameRomaji,
        race: botCharacters.race,
        image: botCharacters.image,
        portraitXv2: botCharacters.portraitXv2,
      })
      .from(botCharacters)
      .where(eq(botCharacters.visible, true));
    match = findCharacterByCanonicalSlug(all, cleanSlug);
  }
  if (!match) return null;

  return {
    slug: formatCharacterSlug(match),
    name: match.name,
    image: resolveCharacterImage(match),
    race: match.race ?? null,
  };
}
