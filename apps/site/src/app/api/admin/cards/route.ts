// SPDX-License-Identifier: Apache-2.0
import { and, asc, count, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MAX_ADMIN_IMAGE_BYTES, sniffAdminImage } from "@/lib/admin-image-upload";
import { verifyAdminImage } from "@/lib/admin-image-verify";
import { db, schema } from "@/lib/db";
import { isCurrentUserAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

const ALLOWED_IMAGE_HOSTS = new Set([
  "www.carddass.com",
  "carddass.com",
  "static.wixstatic.com",
  "www.dbs-cardgame.com",
  "en.dbs-cardgame.com",
  "dbs-cardgame.com",
  "www.dbsdv.com",
  "dbsdv.com",
  "www.bandai.co.jp",
  "bandai.co.jp",
  "www.dbzcollection.fr",
  "dbzcollection.fr",
  "cdn.suruga-ya.jp",
  "80storage.com",
  "www.80storage.com",
  "makeshop-multi-images.akamaized.net",
  "dragonball.center",
  "www.dragonball.center",
  "cdn.dragonballfr.com",
]);

interface R2BucketLike {
  head(key: string): Promise<{ size: number; customMetadata?: Record<string, string> } | null>;
  put(
    key: string,
    value: Uint8Array,
    options?: {
      httpMetadata?: { contentType?: string; cacheControl?: string };
      customMetadata?: Record<string, string>;
    },
  ): Promise<unknown>;
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

async function getCdnBucket(): Promise<R2BucketLike | null> {
  try {
    const cf = (await import("cloudflare:workers")) as { env?: { CDN?: R2BucketLike } };
    return cf.env?.CDN ?? null;
  } catch {
    return null;
  }
}

function createId(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 24);
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .toLowerCase()
    .replace(/^-+|-+$/g, "");
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function mirrorImageToR2(
  cdn: R2BucketLike,
  sourceImageUrl: string,
): Promise<{ url: string; width: number; height: number; sha256: string } | { error: string }> {
  let parsed: URL;
  try {
    parsed = new URL(sourceImageUrl);
  } catch {
    return { error: "invalid_url" };
  }
  if (parsed.protocol !== "https:" || !ALLOWED_IMAGE_HOSTS.has(parsed.hostname.toLowerCase())) {
    return { error: "host_not_allowed" };
  }

  let res: Response;
  try {
    res = await fetch(parsed.href, {
      redirect: "follow",
      signal: AbortSignal.timeout(10_000),
      headers: {
        "User-Agent": "ShenronCardCatalog/1.0 (+https://dragonballfr.com)",
        // Never advertise image/avif: sniffAdminImage() accepts PNG/JPEG/GIF/WebP only,
        // and CDNs like Akamai Image Manager auto-transcode .jpg to AVIF when asked.
        Accept: "image/webp,image/png,image/jpeg,*/*;q=0.8",
      },
    });
  } catch {
    return { error: "fetch_failed" };
  }
  if (!res.ok) return { error: `http_${res.status}` };

  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_ADMIN_IMAGE_BYTES) return { error: "invalid_size" };
  const kind = sniffAdminImage(bytes);
  if (!kind) return { error: "invalid_magic" };

  let dimensions: { width: number; height: number };
  try {
    dimensions = await verifyAdminImage(bytes);
  } catch {
    return { error: "invalid_dimensions" };
  }

  const sha256 = await sha256Hex(bytes);
  const key = `_objects/${sha256}`;
  const existing = await cdn.head(key).catch(() => null);
  if (!existing || existing.customMetadata?.sha256 !== sha256) {
    await cdn.put(key, bytes, {
      httpMetadata: {
        contentType: kind.type,
        cacheControl: "public, max-age=31536000, immutable",
      },
      customMetadata: { sha256 },
    });
  }

  return {
    url: `https://cdn.dragonballfr.com/assets/fluxdown/cards/${sha256}.${kind.ext}`,
    width: dimensions.width,
    height: dimensions.height,
    sha256,
  };
}

/** GET /api/admin/cards — inspect series, sets, and cards (optionally filtering missing images). */
export async function GET(request: Request) {
  if (!(await isCurrentUserAdmin())) return json({ error: "forbidden" }, 403);
  const url = new URL(request.url);
  const seriesId = url.searchParams.get("seriesId")?.trim() || undefined;
  const setId = url.searchParams.get("setId")?.trim() || undefined;
  const missingImage = url.searchParams.get("missingImage") === "1";
  const limit = Math.min(Math.max(1, Number(url.searchParams.get("limit") ?? "100") || 100), 500);
  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? "0") || 0);

  const conditions = [];
  if (seriesId) conditions.push(eq(schema.cardCatalogSeries.id, seriesId));
  if (setId) conditions.push(eq(schema.cardCatalogSets.id, setId));
  if (missingImage) {
    conditions.push(sql`nullif(btrim(${schema.cardCatalogCards.frontImageUrl}), '') is null`);
  }

  const [series, sets, totalRow, cards] = await Promise.all([
    db
      .select({
        id: schema.cardCatalogSeries.id,
        slug: schema.cardCatalogSeries.slug,
        name: schema.cardCatalogSeries.name,
        status: schema.cardCatalogSeries.status,
      })
      .from(schema.cardCatalogSeries)
      .orderBy(asc(schema.cardCatalogSeries.name)),
    db
      .select({
        id: schema.cardCatalogSets.id,
        seriesId: schema.cardCatalogSets.seriesId,
        slug: schema.cardCatalogSets.slug,
        name: schema.cardCatalogSets.name,
        status: schema.cardCatalogSets.status,
      })
      .from(schema.cardCatalogSets)
      .orderBy(asc(schema.cardCatalogSets.name)),
    db
      .select({ value: count() })
      .from(schema.cardCatalogCards)
      .innerJoin(
        schema.cardCatalogSets,
        eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id),
      )
      .innerJoin(
        schema.cardCatalogSeries,
        eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
      )
      .where(conditions.length ? and(...conditions) : undefined),
    db
      .select({
        id: schema.cardCatalogCards.id,
        slug: schema.cardCatalogCards.slug,
        cardNumber: schema.cardCatalogCards.cardNumber,
        name: schema.cardCatalogCards.name,
        nameFr: schema.cardCatalogCards.nameFr,
        nameJa: schema.cardCatalogCards.nameJa,
        setId: schema.cardCatalogCards.setId,
        setName: schema.cardCatalogSets.name,
        seriesName: schema.cardCatalogSeries.name,
        sourceUrl: schema.cardCatalogCards.sourceUrl,
        frontImageUrl: schema.cardCatalogCards.frontImageUrl,
      })
      .from(schema.cardCatalogCards)
      .innerJoin(
        schema.cardCatalogSets,
        eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id),
      )
      .innerJoin(
        schema.cardCatalogSeries,
        eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
      )
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(schema.cardCatalogCards.cardNumber), asc(schema.cardCatalogCards.id))
      .limit(limit)
      .offset(offset),
  ]);

  return json({
    series,
    sets,
    total: Number(totalRow[0]?.value ?? 0),
    offset,
    limit,
    cards,
  });
}

const mirrorArtworkSchema = z.object({
  action: z.literal("mirrorArtwork"),
  items: z
    .array(
      z.object({
        cardId: z.string().min(1).max(80),
        sourceImageUrl: z.string().url().max(2048),
        rights: z.string().trim().min(1).max(400),
      }),
    )
    .min(1)
    .max(20),
});

const upsertSeriesSchema = z.object({
  action: z.literal("upsertSeries"),
  series: z.object({
    slug: z.string().trim().min(1).max(160),
    name: z.string().trim().min(1).max(200),
    publisher: z.string().trim().min(1).max(160).optional(),
    format: z.string().trim().min(1).max(80).optional(),
    language: z.string().trim().min(1).max(20).optional(),
    region: z.string().trim().min(1).max(40).optional(),
    description: z.string().trim().max(1200).optional(),
    sourceLabel: z.string().trim().min(1).max(180),
    sourceUrl: z.string().url().max(2048),
    sourceAccessedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
});

const patchCardsSchema = z.object({
  action: z.literal("patchCards"),
  items: z
    .array(
      z.object({
        cardId: z.string().min(1).max(80),
        cardNumber: z.string().trim().min(1).max(80).optional(),
        name: z.string().trim().min(1).max(240).optional(),
        nameFr: z.string().trim().min(1).max(240).optional(),
        nameJa: z.string().trim().min(1).max(240).optional(),
        rarity: z.string().trim().max(80).optional(),
        releaseDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
        description: z.string().trim().max(1200).optional(),
        sourceImageUrl: z.string().url().max(2048).optional(),
        frontImageRights: z.string().trim().max(400).optional(),
        backSourceImageUrl: z.string().url().max(2048).optional(),
        backImageRights: z.string().trim().max(400).optional(),
        sourceUrl: z.string().url().max(2048).optional(),
      }),
    )
    .min(1)
    .max(20),
});

const upsertSetAndCardsSchema = z.object({
  action: z.literal("upsertSetAndCards"),
  seriesId: z.string().min(1).max(80),
  set: z.object({
    slug: z.string().trim().min(1).max(160),
    name: z.string().trim().min(1).max(200),
    productCode: z.string().trim().max(80).optional(),
    language: z.string().trim().min(1).max(20),
    region: z.string().trim().min(1).max(40),
    releaseDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    sourceLabel: z.string().trim().min(1).max(180),
    sourceUrl: z.string().url().max(2048),
    sourceAccessedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  cards: z
    .array(
      z.object({
        cardNumber: z.string().trim().min(1).max(80),
        name: z.string().trim().min(1).max(240),
        nameFr: z.string().trim().min(1).max(240).optional(),
        nameJa: z.string().trim().min(1).max(240).optional(),
        rarity: z.string().trim().max(80).optional(),
        releaseDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
        description: z.string().trim().max(1200).optional(),
        sourceImageUrl: z.string().url().max(2048).optional(),
        frontImageRights: z.string().trim().max(400).optional(),
        backSourceImageUrl: z.string().url().max(2048).optional(),
        backImageRights: z.string().trim().max(400).optional(),
        sourceLabel: z.string().trim().min(1).max(180),
        sourceUrl: z.string().url().max(2048),
        sourceAccessedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      }),
    )
    .min(1)
    .max(30),
});

const payloadSchema = z.discriminatedUnion("action", [
  mirrorArtworkSchema,
  upsertSeriesSchema,
  patchCardsSchema,
  upsertSetAndCardsSchema,
]);

/** POST /api/admin/cards — mirror official artwork into R2 and/or upsert sets & cards. */
export async function POST(request: Request) {
  if (!(await isCurrentUserAdmin())) return json({ error: "forbidden" }, 403);
  const cdn = await getCdnBucket();
  if (!cdn) return json({ error: "r2_binding_unavailable" }, 503);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const parsed = payloadSchema.safeParse(raw);
  if (!parsed.success) {
    return json({ error: "invalid_payload", issues: parsed.error.issues.slice(0, 10) }, 400);
  }

  const body = parsed.data;
  if (body.action === "mirrorArtwork") {
    let updated = 0;
    const failed: Array<{ cardId: string; error: string }> = [];
    for (const item of body.items) {
      const mirrored = await mirrorImageToR2(cdn, item.sourceImageUrl);
      if ("error" in mirrored) {
        failed.push({ cardId: item.cardId, error: mirrored.error });
        continue;
      }
      await db
        .update(schema.cardCatalogCards)
        .set({
          frontImageUrl: mirrored.url,
          frontImageWidth: mirrored.width,
          frontImageHeight: mirrored.height,
          frontImageSourceUrl: item.sourceImageUrl,
          frontImageRights: item.rights,
          updatedAt: new Date(),
        })
        .where(eq(schema.cardCatalogCards.id, item.cardId));
      updated++;
    }
    if (updated > 0) revalidatePath("/wiki/cards");
    return json({ updated, failed });
  }

  if (body.action === "upsertSeries") {
    const [existingSeries] = await db
      .select()
      .from(schema.cardCatalogSeries)
      .where(eq(schema.cardCatalogSeries.slug, body.series.slug))
      .limit(1);
    if (existingSeries) {
      await db
        .update(schema.cardCatalogSeries)
        .set({
          name: body.series.name,
          publisher: body.series.publisher ?? existingSeries.publisher,
          format: body.series.format ?? existingSeries.format,
          language: body.series.language ?? existingSeries.language,
          region: body.series.region ?? existingSeries.region,
          description: body.series.description ?? existingSeries.description,
          sourceLabel: body.series.sourceLabel,
          sourceUrl: body.series.sourceUrl,
          sourceAccessedAt: body.series.sourceAccessedAt,
          status: "published",
          updatedAt: new Date(),
        })
        .where(eq(schema.cardCatalogSeries.id, existingSeries.id));
      revalidatePath("/wiki/cards");
      return json({ seriesId: existingSeries.id, created: false });
    }
    const seriesId = createId();
    await db.insert(schema.cardCatalogSeries).values({
      id: seriesId,
      slug: body.series.slug,
      name: body.series.name,
      publisher: body.series.publisher ?? "Bandai",
      format: body.series.format ?? "tcg",
      language: body.series.language ?? "ja",
      region: body.series.region ?? "JP",
      description: body.series.description ?? null,
      sourceLabel: body.series.sourceLabel,
      sourceUrl: body.series.sourceUrl,
      sourceAccessedAt: body.series.sourceAccessedAt,
      status: "published",
      updatedAt: new Date(),
    });
    revalidatePath("/wiki/cards");
    return json({ seriesId, created: true });
  }

  if (body.action === "patchCards") {
    let updated = 0;
    const failed: Array<{ cardId: string; error: string }> = [];
    for (const item of body.items) {
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (item.cardNumber !== undefined) patch.cardNumber = item.cardNumber;
      if (item.name !== undefined) patch.name = item.name;
      if (item.nameFr !== undefined) patch.nameFr = item.nameFr;
      if (item.nameJa !== undefined) patch.nameJa = item.nameJa;
      if (item.rarity !== undefined) patch.rarity = item.rarity;
      if (item.releaseDate !== undefined) patch.releaseDate = item.releaseDate;
      if (item.description !== undefined) patch.description = item.description;
      if (item.sourceUrl !== undefined) patch.sourceUrl = item.sourceUrl;

      if (item.sourceImageUrl) {
        const mirrored = await mirrorImageToR2(cdn, item.sourceImageUrl);
        if ("error" in mirrored) {
          failed.push({ cardId: item.cardId, error: mirrored.error });
          continue;
        }
        patch.frontImageUrl = mirrored.url;
        patch.frontImageWidth = mirrored.width;
        patch.frontImageHeight = mirrored.height;
        patch.frontImageSourceUrl = item.sourceImageUrl;
        if (item.frontImageRights) patch.frontImageRights = item.frontImageRights;
      }

      if (item.backSourceImageUrl) {
        const mirroredBack = await mirrorImageToR2(cdn, item.backSourceImageUrl);
        if ("error" in mirroredBack) {
          failed.push({ cardId: item.cardId, error: `back_${mirroredBack.error}` });
          continue;
        }
        patch.backImageUrl = mirroredBack.url;
        patch.backImageSourceUrl = item.backSourceImageUrl;
        if (item.backImageRights) patch.backImageRights = item.backImageRights;
      }

      try {
        await db
          .update(schema.cardCatalogCards)
          .set(patch)
          .where(eq(schema.cardCatalogCards.id, item.cardId));
        updated++;
      } catch (err) {
        failed.push({
          cardId: item.cardId,
          error: err instanceof Error ? err.message.slice(0, 120) : "db_update_failed",
        });
      }
    }
    if (updated > 0) revalidatePath("/wiki/cards");
    return json({ updated, failed });
  }

  // action === "upsertSetAndCards"
  const [existingSet] = await db
    .select()
    .from(schema.cardCatalogSets)
    .where(eq(schema.cardCatalogSets.slug, body.set.slug))
    .limit(1);

  const setId = existingSet?.id ?? createId();
  if (!existingSet) {
    await db.insert(schema.cardCatalogSets).values({
      id: setId,
      seriesId: body.seriesId,
      slug: body.set.slug,
      name: body.set.name,
      productCode: body.set.productCode ?? null,
      language: body.set.language,
      region: body.set.region,
      releaseDate: body.set.releaseDate ?? null,
      releaseDatePrecision: body.set.releaseDate ? "year" : null,
      sourceLabel: body.set.sourceLabel,
      sourceUrl: body.set.sourceUrl,
      sourceAccessedAt: body.set.sourceAccessedAt,
      status: "published",
      updatedAt: new Date(),
    });
  }

  let created = 0;
  let updated = 0;
  const failed: Array<{ cardNumber: string; error: string }> = [];
  for (const row of body.cards) {
    let mirrored: { url: string; width: number; height: number } | null = null;
    if (row.sourceImageUrl) {
      const res = await mirrorImageToR2(cdn, row.sourceImageUrl);
      if ("error" in res) {
        failed.push({ cardNumber: row.cardNumber, error: res.error });
        continue;
      }
      mirrored = res;
    }
    let mirroredBack: { url: string; width: number; height: number } | null = null;
    if (row.backSourceImageUrl) {
      const resBack = await mirrorImageToR2(cdn, row.backSourceImageUrl);
      if (!("error" in resBack)) {
        mirroredBack = resBack;
      }
    }

    const [existing] = await db
      .select()
      .from(schema.cardCatalogCards)
      .where(
        and(
          eq(schema.cardCatalogCards.setId, setId),
          eq(schema.cardCatalogCards.cardNumber, row.cardNumber),
          eq(schema.cardCatalogCards.language, body.set.language),
          eq(schema.cardCatalogCards.region, body.set.region),
        ),
      )
      .limit(1);

    if (existing) {
      await db
        .update(schema.cardCatalogCards)
        .set({
          name: row.name,
          nameFr: row.nameFr ?? existing.nameFr,
          nameJa: row.nameJa ?? existing.nameJa,
          rarity: row.rarity ?? existing.rarity,
          releaseDate: row.releaseDate ?? existing.releaseDate,
          description: row.description ?? existing.description,
          ...(mirrored
            ? {
                frontImageUrl: mirrored.url,
                frontImageWidth: mirrored.width,
                frontImageHeight: mirrored.height,
                frontImageSourceUrl: row.sourceImageUrl ?? existing.frontImageSourceUrl,
                frontImageRights: row.frontImageRights ?? existing.frontImageRights,
              }
            : {}),
          ...(mirroredBack
            ? {
                backImageUrl: mirroredBack.url,
                backImageSourceUrl: row.backSourceImageUrl ?? existing.backImageSourceUrl,
                backImageRights: row.backImageRights ?? existing.backImageRights,
              }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(schema.cardCatalogCards.id, existing.id));
      updated++;
    } else {
      const id = createId();
      await db.insert(schema.cardCatalogCards).values({
        id,
        setId,
        slug: `${slugify(`${row.cardNumber}-${row.name}`)}-${id.slice(0, 6)}`,
        name: row.name,
        nameFr: row.nameFr ?? (body.set.language === "fr" ? row.name : null),
        nameJa: row.nameJa ?? (body.set.language === "ja" ? row.name : null),
        cardNumber: row.cardNumber,
        language: body.set.language,
        region: body.set.region,
        rarity: row.rarity ?? null,
        releaseDate: row.releaseDate ?? body.set.releaseDate ?? null,
        description: row.description ?? null,
        frontImageUrl: mirrored?.url ?? null,
        frontImageWidth: mirrored?.width ?? null,
        frontImageHeight: mirrored?.height ?? null,
        frontImageSourceUrl: mirrored ? (row.sourceImageUrl ?? null) : null,
        frontImageRights: mirrored ? (row.frontImageRights ?? null) : null,
        backImageUrl: mirroredBack?.url ?? null,
        backImageSourceUrl: mirroredBack ? (row.backSourceImageUrl ?? null) : null,
        backImageRights: mirroredBack ? (row.backImageRights ?? null) : null,
        sourceLabel: row.sourceLabel,
        sourceUrl: row.sourceUrl,
        sourceAccessedAt: row.sourceAccessedAt,
        status: "published",
        updatedAt: new Date(),
      });
      created++;
    }
  }

  revalidatePath("/wiki/cards");
  return json({ setId, created, updated, failed });
}
