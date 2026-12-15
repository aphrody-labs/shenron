// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { asc, eq, like, or, sql } from "drizzle-orm";
import { escapeLike } from "@aphrody/shenron-db/repos/wiki";
import { db } from "@/lib/db";
import { botSagas, botTechniques } from "@/db/bot-schema";
import {
  MAX_PINNED_ACHIEVEMENTS,
  sanitizeProfileLoadout,
  type ProfileLoadoutPrefs,
  type ProfileLoadoutSelection,
} from "@/lib/profile-card-media";

export interface WikiLoadoutOption {
  slug: string;
  name: string;
  subtitle: string | null;
}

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

/**
 * Reads the member's curated profile loadout (favorite saga, signature technique,
 * and up to 3 pinned achievements) from `public.user_preferences`.
 * Bypasses Hyperdrive SELECT caching with `clock_timestamp()`.
 */
export async function readProfileLoadout(discordId: string): Promise<ProfileLoadoutPrefs> {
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
  return sanitizeProfileLoadout(prefs.profileLoadout);
}

/**
 * Atomically merges `profileLoadout` into `public.user_preferences` using exact camelCase columns.
 */
export async function writeProfileLoadout(
  discordId: string,
  next: ProfileLoadoutPrefs,
): Promise<ProfileLoadoutPrefs> {
  const normalized = sanitizeProfileLoadout(next);
  const identity = `d:${discordId}`;
  const newId = `pl_${discordId}_${Date.now().toString(36)}`;
  const patchJson = JSON.stringify({ profileLoadout: normalized });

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
  return prefs.profileLoadout ? sanitizeProfileLoadout(prefs.profileLoadout) : normalized;
}

export async function searchWikiSagas(query: string, limit = 24): Promise<WikiLoadoutOption[]> {
  const cleanLimit = Math.min(48, Math.max(1, Math.trunc(limit)));
  const q = query.trim();
  const base = db
    .select({
      slug: botSagas.slug,
      name: botSagas.name,
      series: botSagas.series,
    })
    .from(botSagas);
  const rows = q
    ? await base
        .where(
          or(
            like(sql`lower(${botSagas.name})`, `%${escapeLike(q.toLowerCase())}%`),
            like(sql`lower(coalesce(${botSagas.series}, ''))`, `%${escapeLike(q.toLowerCase())}%`),
          ),
        )
        .orderBy(asc(botSagas.orderIdx), asc(botSagas.id))
        .limit(cleanLimit)
    : await base.orderBy(asc(botSagas.orderIdx), asc(botSagas.id)).limit(cleanLimit);

  return rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    subtitle: r.series ?? null,
  }));
}

export async function findWikiSagaBySlug(slug: string): Promise<ProfileLoadoutSelection | null> {
  const clean = slug.trim();
  if (!clean || clean.length > 120) return null;
  const rows = await db
    .select({ slug: botSagas.slug, name: botSagas.name })
    .from(botSagas)
    .where(eq(botSagas.slug, clean))
    .limit(1);
  const hit = rows[0];
  return hit ? { slug: hit.slug, name: hit.name } : null;
}

export async function searchWikiTechniques(
  query: string,
  limit = 24,
): Promise<WikiLoadoutOption[]> {
  const cleanLimit = Math.min(48, Math.max(1, Math.trunc(limit)));
  const q = query.trim();
  const base = db
    .select({
      slug: botTechniques.slug,
      name: botTechniques.name,
      type: botTechniques.type,
    })
    .from(botTechniques);
  const rows = q
    ? await base
        .where(
          or(
            like(sql`lower(${botTechniques.name})`, `%${escapeLike(q.toLowerCase())}%`),
            like(
              sql`lower(coalesce(${botTechniques.nameRomaji}, ''))`,
              `%${escapeLike(q.toLowerCase())}%`,
            ),
          ),
        )
        .orderBy(asc(botTechniques.id))
        .limit(cleanLimit)
    : await base.orderBy(asc(botTechniques.id)).limit(cleanLimit);

  return rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    subtitle: r.type ?? null,
  }));
}

export async function findWikiTechniqueBySlug(
  slug: string,
): Promise<ProfileLoadoutSelection | null> {
  const clean = slug.trim();
  if (!clean || clean.length > 120) return null;
  const rows = await db
    .select({ slug: botTechniques.slug, name: botTechniques.name })
    .from(botTechniques)
    .where(eq(botTechniques.slug, clean))
    .limit(1);
  const hit = rows[0];
  return hit ? { slug: hit.slug, name: hit.name } : null;
}

export async function readOwnedAchievementCodes(discordId: string): Promise<Set<string>> {
  const raw = await db
    .execute(sql`
      SELECT code, clock_timestamp() AS _fresh
      FROM bot.achievements
      WHERE user_id = ${discordId}
      LIMIT 200
    `)
    .catch(() => []);
  return new Set(
    toRows<{ code?: string | null }>(raw)
      .map((r) => r.code?.trim() || "")
      .filter(Boolean),
  );
}

export { MAX_PINNED_ACHIEVEMENTS };
