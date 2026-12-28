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
  "cdn.dbmedia.fun",
  "media.dbmedia.fun",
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

const DEFAULT_CARD_IMAGE_RIGHTS = "© Bird Studio / Shueisha, Toei Animation";

function normalizeCardAssetUrl(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return null;
  if (trimmed.startsWith("./assets/")) {
    return `https://cdn.dbmedia.fun/${trimmed.slice(2)}`;
  }
  if (trimmed.startsWith("/assets/")) {
    return `https://cdn.dbmedia.fun${trimmed}`;
  }
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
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
    url: `https://cdn.dbmedia.fun/assets/fluxdown/cards/${sha256}.${kind.ext}`,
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
  const cardId = url.searchParams.get("cardId")?.trim() || undefined;
  const slug = url.searchParams.get("slug")?.trim() || undefined;
  const missingImage = url.searchParams.get("missingImage") === "1";
  const limit = Math.min(Math.max(1, Number(url.searchParams.get("limit") ?? "100") || 100), 500);
  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? "0") || 0);

  const conditions = [];
  if (seriesId) conditions.push(eq(schema.cardCatalogSeries.id, seriesId));
  if (setId) conditions.push(eq(schema.cardCatalogSets.id, setId));
  if (cardId) conditions.push(eq(schema.cardCatalogCards.id, cardId));
  if (slug) conditions.push(eq(schema.cardCatalogCards.slug, slug));
  if (missingImage) {
    conditions.push(sql`nullif(btrim(${schema.cardCatalogCards.frontImageUrl}), '') is null`);
  }

  // Strictly sequential queries on Cloudflare Hyperdrive (never Promise.all on one pg.Client).
  const series = await db
    .select({
      id: schema.cardCatalogSeries.id,
      slug: schema.cardCatalogSeries.slug,
      name: schema.cardCatalogSeries.name,
      status: schema.cardCatalogSeries.status,
    })
    .from(schema.cardCatalogSeries)
    .orderBy(asc(schema.cardCatalogSeries.name));

  const sets = await db
    .select({
      id: schema.cardCatalogSets.id,
      seriesId: schema.cardCatalogSets.seriesId,
      slug: schema.cardCatalogSets.slug,
      name: schema.cardCatalogSets.name,
      status: schema.cardCatalogSets.status,
    })
    .from(schema.cardCatalogSets)
    .orderBy(asc(schema.cardCatalogSets.name));

  const totalRow = await db
    .select({ value: count() })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(conditions.length ? and(...conditions) : undefined);

  const cards = await db
    .select({
      id: schema.cardCatalogCards.id,
      slug: schema.cardCatalogCards.slug,
      cardNumber: schema.cardCatalogCards.cardNumber,
      name: schema.cardCatalogCards.name,
      nameFr: schema.cardCatalogCards.nameFr,
      nameJa: schema.cardCatalogCards.nameJa,
      rarity: schema.cardCatalogCards.rarity,
      language: schema.cardCatalogCards.language,
      region: schema.cardCatalogCards.region,
      releaseDate: schema.cardCatalogCards.releaseDate,
      description: schema.cardCatalogCards.description,
      status: schema.cardCatalogCards.status,
      setId: schema.cardCatalogCards.setId,
      setName: schema.cardCatalogSets.name,
      seriesName: schema.cardCatalogSeries.name,
      sourceLabel: schema.cardCatalogCards.sourceLabel,
      sourceUrl: schema.cardCatalogCards.sourceUrl,
      sourceAccessedAt: schema.cardCatalogCards.sourceAccessedAt,
      frontImageUrl: schema.cardCatalogCards.frontImageUrl,
      frontImageWidth: schema.cardCatalogCards.frontImageWidth,
      frontImageHeight: schema.cardCatalogCards.frontImageHeight,
      frontImageSourceUrl: schema.cardCatalogCards.frontImageSourceUrl,
      frontImageRights: schema.cardCatalogCards.frontImageRights,
      backImageUrl: schema.cardCatalogCards.backImageUrl,
      backImageSourceUrl: schema.cardCatalogCards.backImageSourceUrl,
      backImageRights: schema.cardCatalogCards.backImageRights,
    })
    .from(schema.cardCatalogCards)
    .innerJoin(schema.cardCatalogSets, eq(schema.cardCatalogCards.setId, schema.cardCatalogSets.id))
    .innerJoin(
      schema.cardCatalogSeries,
      eq(schema.cardCatalogSets.seriesId, schema.cardCatalogSeries.id),
    )
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(asc(schema.cardCatalogCards.cardNumber), asc(schema.cardCatalogCards.id))
    .limit(limit)
    .offset(offset);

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
        nameFr: z.string().trim().max(240).nullable().optional(),
        nameJa: z.string().trim().max(240).nullable().optional(),
        rarity: z.string().trim().max(80).nullable().optional(),
        language: z.string().trim().min(1).max(20).optional(),
        region: z.string().trim().min(1).max(40).optional(),
        status: z.enum(["draft", "published", "archived"]).optional(),
        releaseDate: z
          .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")])
          .nullable()
          .optional(),
        description: z.string().trim().max(8000).nullable().optional(),
        frontImageUrl: z.string().trim().max(2048).nullable().optional(),
        frontImageWidth: z.number().int().positive().max(12_000).nullable().optional(),
        frontImageHeight: z.number().int().positive().max(12_000).nullable().optional(),
        frontImageSourceUrl: z.string().url().max(2048).nullable().optional(),
        backImageUrl: z.string().trim().max(2048).nullable().optional(),
        backImageSourceUrl: z.string().url().max(2048).nullable().optional(),
        sourceImageUrl: z.string().url().max(2048).optional(),
        frontImageRights: z.string().trim().max(400).nullable().optional(),
        backSourceImageUrl: z.string().url().max(2048).optional(),
        backImageRights: z.string().trim().max(400).nullable().optional(),
        sourceLabel: z.string().trim().min(1).max(180).optional(),
        sourceUrl: z.string().url().max(2048).optional(),
      }),
    )
    .min(1)
    .max(20),
});

const createCardSchema = z.object({
  action: z.literal("createCard"),
  card: z.object({
    setId: z.string().min(1).max(80),
    cardNumber: z.string().trim().min(1).max(80),
    name: z.string().trim().min(1).max(240),
    nameFr: z.string().trim().max(240).optional(),
    nameJa: z.string().trim().max(240).optional(),
    rarity: z.string().trim().max(80).optional(),
    language: z.string().trim().min(1).max(20).default("fr"),
    region: z.string().trim().min(1).max(40).default("FR"),
    releaseDate: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")]).optional(),
    description: z.string().trim().max(8000).optional(),
    frontImageUrl: z.string().trim().max(2048).optional(),
    frontImageWidth: z.number().int().positive().max(12_000).nullable().optional(),
    frontImageHeight: z.number().int().positive().max(12_000).nullable().optional(),
    sourceImageUrl: z.string().url().max(2048).optional(),
    frontImageRights: z.string().trim().max(400).optional(),
    backImageUrl: z.string().trim().max(2048).optional(),
    backSourceImageUrl: z.string().url().max(2048).optional(),
    backImageRights: z.string().trim().max(400).optional(),
    sourceLabel: z.string().trim().min(1).max(180).default("Dragon Ball FR — Archive éditoriale"),
    sourceUrl: z.string().url().max(2048).default("https://dragonballfr.com/wiki/cards"),
    sourceAccessedAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    status: z.enum(["draft", "published", "archived"]).default("published"),
  }),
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
  createCardSchema,
  upsertSetAndCardsSchema,
]);

/** POST /api/admin/cards — mirror official artwork into R2 and/or upsert sets & cards. */
export async function POST(request: Request) {
  if (!(await isCurrentUserAdmin())) return json({ error: "forbidden" }, 403);
  const cdn = await getCdnBucket();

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
    if (!cdn) return json({ error: "r2_binding_unavailable" }, 503);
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
    const updatedSlugs: string[] = [];
    const failed: Array<{ cardId: string; error: string }> = [];
    for (const item of body.items) {
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (item.cardNumber !== undefined) patch.cardNumber = item.cardNumber;
      if (item.name !== undefined) patch.name = item.name;
      if (item.nameFr !== undefined) patch.nameFr = item.nameFr || null;
      if (item.nameJa !== undefined) patch.nameJa = item.nameJa || null;
      if (item.rarity !== undefined) patch.rarity = item.rarity || null;
      if (item.language !== undefined) patch.language = item.language;
      if (item.region !== undefined) patch.region = item.region;
      if (item.status !== undefined) patch.status = item.status;
      if (item.releaseDate !== undefined) patch.releaseDate = item.releaseDate || null;
      if (item.description !== undefined) patch.description = item.description || null;
      if (item.sourceLabel !== undefined) patch.sourceLabel = item.sourceLabel;
      if (item.sourceUrl !== undefined) patch.sourceUrl = item.sourceUrl;
      if (item.frontImageRights !== undefined) {
        patch.frontImageRights = item.frontImageRights?.trim() || null;
      }
      if (item.backImageRights !== undefined) {
        patch.backImageRights = item.backImageRights?.trim() || null;
      }

      if (item.frontImageUrl !== undefined) {
        const normalizedFront = normalizeCardAssetUrl(item.frontImageUrl);
        patch.frontImageUrl = normalizedFront;
        if (!normalizedFront) {
          patch.frontImageSourceUrl = null;
          patch.frontImageRights = null;
          patch.frontImageWidth = null;
          patch.frontImageHeight = null;
        } else {
          patch.frontImageSourceUrl = item.frontImageSourceUrl?.trim() || normalizedFront;
          patch.frontImageRights = item.frontImageRights?.trim() || DEFAULT_CARD_IMAGE_RIGHTS;
        }
      }
      if (item.frontImageWidth !== undefined) patch.frontImageWidth = item.frontImageWidth;
      if (item.frontImageHeight !== undefined) patch.frontImageHeight = item.frontImageHeight;
      if (item.backImageUrl !== undefined) {
        const normalizedBack = normalizeCardAssetUrl(item.backImageUrl);
        patch.backImageUrl = normalizedBack;
        if (!normalizedBack) {
          patch.backImageSourceUrl = null;
          patch.backImageRights = null;
        } else {
          patch.backImageSourceUrl = item.backImageSourceUrl?.trim() || normalizedBack;
          patch.backImageRights = item.backImageRights?.trim() || DEFAULT_CARD_IMAGE_RIGHTS;
        }
      }

      if (item.sourceImageUrl) {
        if (!cdn) {
          failed.push({ cardId: item.cardId, error: "r2_binding_unavailable" });
          continue;
        }
        const mirrored = await mirrorImageToR2(cdn, item.sourceImageUrl);
        if ("error" in mirrored) {
          failed.push({ cardId: item.cardId, error: mirrored.error });
          continue;
        }
        patch.frontImageUrl = mirrored.url;
        patch.frontImageWidth = mirrored.width;
        patch.frontImageHeight = mirrored.height;
        patch.frontImageSourceUrl = item.sourceImageUrl;
        patch.frontImageRights = item.frontImageRights?.trim() || DEFAULT_CARD_IMAGE_RIGHTS;
      }

      if (item.backSourceImageUrl) {
        if (!cdn) {
          failed.push({ cardId: item.cardId, error: "r2_binding_unavailable" });
          continue;
        }
        const mirroredBack = await mirrorImageToR2(cdn, item.backSourceImageUrl);
        if ("error" in mirroredBack) {
          failed.push({ cardId: item.cardId, error: `back_${mirroredBack.error}` });
          continue;
        }
        patch.backImageUrl = mirroredBack.url;
        patch.backImageSourceUrl = item.backSourceImageUrl;
        patch.backImageRights = item.backImageRights?.trim() || DEFAULT_CARD_IMAGE_RIGHTS;
      }

      try {
        const rows = await db
          .update(schema.cardCatalogCards)
          .set(patch)
          .where(eq(schema.cardCatalogCards.id, item.cardId))
          .returning({ slug: schema.cardCatalogCards.slug });
        if (rows[0]?.slug) updatedSlugs.push(rows[0].slug);
        updated++;
      } catch (err) {
        failed.push({
          cardId: item.cardId,
          error: err instanceof Error ? err.message.slice(0, 120) : "db_update_failed",
        });
      }
    }
    if (updated > 0) {
      revalidatePath("/wiki/cards");
      for (const s of updatedSlugs) revalidatePath(`/wiki/cards/${s}`);
    }
    return json({ updated, updatedSlugs, failed });
  }

  if (body.action === "createCard") {
    const c = body.card;
    const [targetSet] = await db
      .select({ id: schema.cardCatalogSets.id })
      .from(schema.cardCatalogSets)
      .where(eq(schema.cardCatalogSets.id, c.setId))
      .limit(1);
    if (!targetSet) return json({ error: "set_not_found" }, 404);

    let frontUrl = normalizeCardAssetUrl(c.frontImageUrl);
    let frontW = frontUrl ? (c.frontImageWidth ?? null) : null;
    let frontH = frontUrl ? (c.frontImageHeight ?? null) : null;
    let frontSrcUrl: string | null = frontUrl;
    if (c.sourceImageUrl) {
      if (!cdn) return json({ error: "r2_binding_unavailable" }, 503);
      const mirrored = await mirrorImageToR2(cdn, c.sourceImageUrl);
      if ("error" in mirrored) return json({ error: mirrored.error }, 400);
      frontUrl = mirrored.url;
      frontW = mirrored.width;
      frontH = mirrored.height;
      frontSrcUrl = c.sourceImageUrl;
    }

    let backUrl = normalizeCardAssetUrl(c.backImageUrl);
    let backSrcUrl: string | null = backUrl;
    if (c.backSourceImageUrl) {
      if (!cdn) return json({ error: "r2_binding_unavailable" }, 503);
      const mirroredBack = await mirrorImageToR2(cdn, c.backSourceImageUrl);
      if ("error" in mirroredBack) return json({ error: `back_${mirroredBack.error}` }, 400);
      backUrl = mirroredBack.url;
      backSrcUrl = c.backSourceImageUrl;
    }

    const id = createId();
    const slug = `${slugify(`${c.cardNumber}-${c.name}`) || "card"}-${id.slice(0, 6)}`;
    const today = new Date().toISOString().slice(0, 10);
    try {
      await db.insert(schema.cardCatalogCards).values({
        id,
        setId: c.setId,
        slug,
        name: c.name,
        nameFr: c.nameFr?.trim() || (c.language === "fr" ? c.name : null),
        nameJa: c.nameJa?.trim() || (c.language === "ja" ? c.name : null),
        cardNumber: c.cardNumber,
        language: c.language,
        region: c.region,
        rarity: c.rarity?.trim() || null,
        releaseDate: c.releaseDate?.trim() || null,
        description: c.description?.trim() || null,
        frontImageUrl: frontUrl,
        frontImageWidth: frontW,
        frontImageHeight: frontH,
        frontImageSourceUrl: frontSrcUrl,
        frontImageRights: frontUrl ? c.frontImageRights?.trim() || DEFAULT_CARD_IMAGE_RIGHTS : null,
        backImageUrl: backUrl,
        backImageSourceUrl: backSrcUrl,
        backImageRights: backUrl ? c.backImageRights?.trim() || DEFAULT_CARD_IMAGE_RIGHTS : null,
        sourceLabel: c.sourceLabel,
        sourceUrl: c.sourceUrl,
        sourceAccessedAt: c.sourceAccessedAt ?? today,
        status: c.status,
        updatedAt: new Date(),
      });
    } catch (err) {
      return json(
        { error: err instanceof Error ? err.message.slice(0, 160) : "create_failed" },
        400,
      );
    }
    revalidatePath("/wiki/cards");
    revalidatePath(`/wiki/cards/${slug}`);
    return json({ cardId: id, slug, created: true }, 201);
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
      if (!cdn) {
        failed.push({ cardNumber: row.cardNumber, error: "r2_binding_unavailable" });
        continue;
      }
      const res = await mirrorImageToR2(cdn, row.sourceImageUrl);
      if ("error" in res) {
        failed.push({ cardNumber: row.cardNumber, error: res.error });
        continue;
      }
      mirrored = res;
    }
    let mirroredBack: { url: string; width: number; height: number } | null = null;
    if (row.backSourceImageUrl) {
      if (cdn) {
        const resBack = await mirrorImageToR2(cdn, row.backSourceImageUrl);
        if (!("error" in resBack)) {
          mirroredBack = resBack;
        }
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
