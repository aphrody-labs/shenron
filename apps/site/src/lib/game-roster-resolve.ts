// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { botCharacters } from "@aphrody/shenron-db/bot-schema";
import { formatCharacterSlug } from "@aphrody/shenron-config/wiki-slugs";
import { assetUrl } from "@/lib/assets";
import {
  getGameRosterDefinition,
  type RosterTag,
} from "@/data/games/game-rosters";

export interface ResolvedRosterCharacter {
  key: string;
  name: string;
  href: string | null;
  image: string | null;
  tag: RosterTag;
  forms: readonly string[];
}

export interface ResolvedGameRoster {
  characters: ResolvedRosterCharacter[];
  totalSlots: number | null;
  hubHref: "/legends" | "/dokkan" | null;
  unannounced: boolean;
}

interface JoinedDbCharacter {
  id: number;
  name: string;
  name_ja?: string | null;
  image?: string | null;
  slug?: string | null;
}

/**
 * Resolve a game's complete playable character roster by merging any editorial
 * `bot.db_game_characters` links with the verified static game roster registry,
 * hydrating real character portraits and `/wiki/characters/<slug>` links in one read-only query.
 */
export async function resolveGameRoster(
  slug: string,
  dbCharacters: readonly JoinedDbCharacter[] = [],
): Promise<ResolvedGameRoster> {
  const def = getGameRosterDefinition(slug);
  if (def?.unannounced && dbCharacters.length === 0) {
    return {
      characters: [],
      totalSlots: null,
      hubHref: null,
      unannounced: true,
    };
  }

  const charById = new Map<number, { id: number; name: string; image: string | null; slug: string }>();
  for (const c of dbCharacters) {
    charById.set(c.id, {
      id: c.id,
      name: c.name,
      image: c.image ? assetUrl(c.image) : null,
      slug: c.slug || formatCharacterSlug(c),
    });
  }

  const neededIds = new Set<number>();
  for (const entry of def?.entries ?? []) {
    if (entry.wikiCharId && !charById.has(entry.wikiCharId)) {
      neededIds.add(entry.wikiCharId);
    }
  }

  if (neededIds.size > 0) {
    try {
      const rows = await db
        .select({
          id: botCharacters.id,
          name: botCharacters.name,
          nameJa: botCharacters.nameJa,
          image: botCharacters.image,
        })
        .from(botCharacters)
        .where(and(inArray(botCharacters.id, [...neededIds]), eq(botCharacters.visible, true)));
      for (const row of rows) {
        charById.set(row.id, {
          id: row.id,
          name: row.name,
          image: row.image ? assetUrl(row.image) : null,
          slug: formatCharacterSlug({ id: row.id, name: row.name, nameJa: row.nameJa }),
        });
      }
    } catch {
      // Read-only fallback: keep names even if DB portrait lookup temporarily fails.
    }
  }

  const seenKeys = new Set<string>();
  const resolved: ResolvedRosterCharacter[] = [];

  for (const [idx, entry] of (def?.entries ?? []).entries()) {
    const linked = entry.wikiCharId ? charById.get(entry.wikiCharId) : undefined;
    const key = `${entry.wikiCharId ?? "custom"}-${entry.name}-${idx}`;
    seenKeys.add(key);
    resolved.push({
      key,
      name: entry.name,
      href: linked ? `/wiki/characters/${linked.slug}` : null,
      image: linked?.image ?? null,
      tag: entry.tag ?? "base",
      forms: entry.forms ?? [],
    });
  }

  // Append any extra editorial `db_game_characters` links not already covered by `def`.
  const coveredIds = new Set(
    (def?.entries ?? []).map((e) => e.wikiCharId).filter((id): id is number => Boolean(id)),
  );
  for (const c of dbCharacters) {
    if (coveredIds.has(c.id)) continue;
    const linked = charById.get(c.id)!;
    const key = `db-${c.id}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    resolved.push({
      key,
      name: linked.name,
      href: `/wiki/characters/${linked.slug}`,
      image: linked.image,
      tag: "base",
      forms: [],
    });
  }

  return {
    characters: resolved,
    totalSlots: def?.totalSlots ?? null,
    hubHref: def?.hubHref ?? null,
    unannounced: Boolean(def?.unannounced),
  };
}
