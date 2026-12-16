// SPDX-License-Identifier: Apache-2.0
/**
 * Helpers for editing curated (synthetic negative-ID) character saga variants
 * directly from public character pages via `/api/wiki-admin`.
 *
 * When an admin clicks "Modifier -> Variante" or "Modifier -> Apparences" on a
 * curated saga variant that does not yet have a row in `bot.db_character_variants`,
 * this helper resolves any existing DB row by slug or materializes the row via
 * `POST /api/wiki-admin/db_character_variants` so the edit succeeds cleanly.
 */
import type { apiAt } from "@/lib/admin-api";

export interface CuratedVariantSeed {
  characterId: number;
  slug: string;
  sagaId?: number | null;
  sagaSlug?: string | null;
  sagaName: string;
  sagaSeries?: string | null;
  label: string;
  displayName?: string | null;
  nameJa?: string | null;
  form?: string | null;
  image?: string | null;
  age?: number | null;
  powerLevel?: string | null;
  ki?: string | null;
  maxKi?: string | null;
  role?: string | null;
  affiliation?: string | null;
  summary?: string | null;
  article?: string | null;
}

type WikiAdminClient = ReturnType<typeof apiAt>;

function normText(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function isSyntheticVariantId(id: string | number | null | undefined): boolean {
  const n = Number(id);
  return Number.isFinite(n) && n < 1;
}

/** Find an existing persisted DB variant matching `seed.slug` or `sagaId` for `seed.characterId`. */
export async function findExistingDbVariant(
  client: WikiAdminClient,
  characterId: string | number,
  slug: string,
  sagaId?: number | null,
): Promise<Record<string, unknown> | null> {
  const res = await client.get<{ rows?: Record<string, unknown>[] }>(
    `/db_character_variants?as=byParent&col=characterId&id=${encodeURIComponent(String(characterId))}`,
  );
  const rows = res.rows ?? [];
  const target = slug.trim().toLowerCase();
  const bySlug = rows.find(
    (r) =>
      String(r.slug ?? "")
        .trim()
        .toLowerCase() === target,
  );
  if (bySlug) return bySlug;
  if (typeof sagaId === "number" && sagaId > 0) {
    const bySaga = rows.find((r) => Number(r.sagaId) === sagaId);
    if (bySaga) return bySaga;
  }
  return null;
}

/** Resolve the best matching `db_sagas.id` for a curated variant seed. */
export async function resolveDbSagaId(
  client: WikiAdminClient,
  seed: CuratedVariantSeed,
): Promise<number> {
  if (typeof seed.sagaId === "number" && seed.sagaId > 0) return seed.sagaId;
  const res = await client.get<{ options?: Array<{ value: string; label: string }> }>(
    "/db_sagas?as=options",
  );
  const options = res.options ?? [];
  if (options.length === 0) {
    throw new Error("Aucune saga disponible dans la base pour rattacher cette variante.");
  }

  const wantedName = normText(seed.sagaName);
  const wantedSlug = normText(seed.sagaSlug);
  const wantedSeries = normText(seed.sagaSeries);

  const exact = options.find((opt) => {
    const lbl = normText(opt.label);
    return (wantedName && lbl.includes(wantedName)) || (wantedSlug && lbl.includes(wantedSlug));
  });
  if (exact) return Number(exact.value);

  const tokens = new Set(
    `${wantedName} ${wantedSlug}`
      .split(" ")
      .filter(
        (tok) =>
          tok.length >= 3 && !["saga", "arc", "des", "les", "pour", "dbs", "dbz"].includes(tok),
      ),
  );
  let bestOpt: { value: string; score: number } | null = null;
  for (const opt of options) {
    const lbl = normText(opt.label);
    let score = 0;
    for (const tok of tokens) {
      if (lbl.includes(tok)) score += 2;
    }
    if (wantedSeries && lbl.includes(wantedSeries)) score += 1;
    if (score > 0 && (!bestOpt || score > bestOpt.score)) {
      bestOpt = { value: opt.value, score };
    }
  }
  if (bestOpt) return Number(bestOpt.value);

  return Number(options[0]!.value);
}

/**
 * Ensure a curated variant exists as a real row in `bot.db_character_variants`.
 * Returns the persisted row (with a positive `id`). If a matching row already
 * exists by slug or (characterId, sagaId), applies `overrides` to it cleanly.
 */
export async function ensurePersistedVariant(
  client: WikiAdminClient,
  seed: CuratedVariantSeed,
  overrides: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  const sagaId = await resolveDbSagaId(client, seed);
  const existing = await findExistingDbVariant(client, seed.characterId, seed.slug, sagaId);
  if (existing && Number(existing.id) > 0) {
    if (Object.keys(overrides).length > 0) {
      const updated = await client.put<{ ok: boolean; row?: Record<string, unknown> }>(
        `/db_character_variants/${encodeURIComponent(String(existing.id))}`,
        overrides,
      );
      return updated.row ?? { ...existing, ...overrides };
    }
    return existing;
  }

  const payload: Record<string, unknown> = {
    characterId: Number(seed.characterId),
    sagaId,
    slug: seed.slug,
    label: seed.label || seed.sagaName,
    displayName: seed.displayName ?? null,
    nameJa: seed.nameJa ?? null,
    form: seed.form ?? null,
    image: seed.image ?? null,
    age: seed.age ?? null,
    powerLevel: seed.powerLevel ?? null,
    ki: seed.ki ?? null,
    maxKi: seed.maxKi ?? null,
    role: seed.role ?? null,
    affiliation: seed.affiliation ?? null,
    summary: seed.summary ?? null,
    article: seed.article ?? null,
    visible: true,
    ...overrides,
  };
  try {
    const created = await client.post<{ ok: boolean; row?: Record<string, unknown> }>(
      "/db_character_variants",
      payload,
    );
    if (!created.row || Number(created.row.id) < 1) {
      throw new Error("Impossible de créer la variante en base.");
    }
    return created.row;
  } catch (err) {
    // Handle race or (characterId, sagaId) unique conflict by locating and updating the existing row.
    const fallback = await findExistingDbVariant(client, seed.characterId, seed.slug, sagaId);
    if (fallback && Number(fallback.id) > 0) {
      if (Object.keys(overrides).length > 0) {
        const updated = await client.put<{ ok: boolean; row?: Record<string, unknown> }>(
          `/db_character_variants/${encodeURIComponent(String(fallback.id))}`,
          overrides,
        );
        return updated.row ?? { ...fallback, ...overrides };
      }
      return fallback;
    }
    throw err;
  }
}
