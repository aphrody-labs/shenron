#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Tier 2 visual indexing & embedding backfill CLI for Dragon Ball Google Lens.
 *
 * Computes perceptual hashes (`dHash` / `aHash`), HSV/RGB color signatures,
 * and optional SigLIP2 / vision embedding metadata across anime frames,
 * manga pages, databook plates, and official cards.
 *
 * Also acts as the canonical generator for `apps/site/src/lib/lens-frame-index.json`.
 *
 * Usage:
 *   bun scripts/ops/lens-index-visuals.ts --sync-site-index
 *   bun scripts/ops/lens-index-visuals.ts --source all --limit 250 --fetch-hashes --out data/lens-visuals.jsonl
 *   bun scripts/ops/lens-index-visuals.ts --source manga,databooks,cards --dry-run
 */

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { decodeRgba } from "@aphrody/shenron-media/images/rgba";
import { SQL } from "bun";
import { computeSignatureFromRgba } from "../../apps/site/src/lib/lens-hash";
import type {
  LensFrameIndexDocument,
  LensFrameIndexEntry,
  LensMatchKind,
  LensVisualIndexEntry,
} from "../../apps/site/src/lib/lens-types";

export type LensIndexSource = "frames" | "manga" | "databooks" | "cards" | "all";

export interface LensIndexCliOptions {
  sources: Set<Exclude<LensIndexSource, "all">>;
  limit: number | null;
  concurrency: number;
  dryRun: boolean;
  fetchHashes: boolean;
  syncSiteIndex: boolean;
  rehash: boolean;
  writePg: boolean;
  outPath: string;
  embedEndpoint: string | null;
  embedModel: string;
}

export interface RawFrameCatalog {
  version: number;
  base: string;
  totals?: { episodes?: number; frames?: number; usable?: number };
  frames: Array<{
    p: string;
    e: number;
    s: string;
    n: number;
    t: number;
    q?: number;
    d: string;
    h: number;
    l: number;
    k: number;
    sa: number;
    f?: [number, number];
  }>;
}

export interface VisualBackfillRecord {
  id: string;
  kind: LensMatchKind;
  title: string;
  subtitle: string;
  locator: string;
  url: string;
  imageUrl: string;
  dHash: string | null;
  aHash: string | null;
  dominantHex: string;
  hue: number;
  luma: number;
  contrast: number;
  saturation: number;
  embeddingModel: string | null;
  embeddingDim: number;
  embedding: number[] | null;
  indexedAt: string;
}

const DEFAULT_OUT_PATH = "data/lens-visuals.jsonl";
const SITE_INDEX_REL_PATH = "apps/site/src/lib/lens-frame-index.ts";
const FRAME_CATALOG_REL_PATH = "apps/bot/assets/render/frame-catalog.json";
const DEFAULT_CDN_BASE = "https://cdn.dragonballfr.com";
const DEFAULT_SITE_BASE = "https://dragonballfr.com";

export function parseCliArgs(argv: readonly string[]): LensIndexCliOptions {
  const getOpt = (name: string): string | null => {
    const idx = argv.indexOf(`--${name}`);
    if (idx === -1) return null;
    const val = argv[idx + 1];
    return val && !val.startsWith("--") ? val : null;
  };
  const hasFlag = (name: string): boolean => argv.includes(`--${name}`);

  const rawSource = (getOpt("source") ?? "frames").toLowerCase();
  const sources = new Set<Exclude<LensIndexSource, "all">>();
  for (const token of rawSource
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)) {
    if (token === "all") {
      sources.add("frames");
      sources.add("manga");
      sources.add("databooks");
      sources.add("cards");
    } else if (
      token === "frames" ||
      token === "manga" ||
      token === "databooks" ||
      token === "cards"
    ) {
      sources.add(token);
    } else {
      throw new Error(`Unsupported --source value: ${token}`);
    }
  }
  if (sources.size === 0) sources.add("frames");

  const limitRaw = getOpt("limit");
  const limit = limitRaw ? Number.parseInt(limitRaw, 10) : null;
  if (limit !== null && (!Number.isInteger(limit) || limit < 1)) {
    throw new Error("--limit must be a positive integer");
  }

  const concRaw = getOpt("concurrency");
  const concurrency = concRaw ? Number.parseInt(concRaw, 10) : 8;
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 32) {
    throw new Error("--concurrency must be an integer between 1 and 32");
  }

  return {
    sources,
    limit,
    concurrency,
    dryRun: hasFlag("dry-run"),
    fetchHashes: hasFlag("fetch-hashes"),
    syncSiteIndex: hasFlag("sync-site-index"),
    rehash: hasFlag("rehash"),
    writePg: hasFlag("write-pg"),
    outPath: getOpt("out") ?? DEFAULT_OUT_PATH,
    embedEndpoint: getOpt("embed-url") ?? process.env.SHENRON_VISION_EMBED_URL?.trim() ?? null,
    embedModel:
      getOpt("embed-model") ??
      process.env.SHENRON_VISION_EMBED_MODEL?.trim() ??
      "google/siglip2-base-patch16-224",
  };
}

export function resolveMediaUrlForIndex(
  raw: string | null | undefined,
  cdnBase = DEFAULT_CDN_BASE,
  siteBase = DEFAULT_SITE_BASE,
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("./")) return `${cdnBase}/${trimmed.slice(2)}`;
  if (trimmed.startsWith("/assets/")) return `${cdnBase}${trimmed}`;
  if (trimmed.startsWith("assets/")) return `${cdnBase}/${trimmed}`;
  if (trimmed.startsWith("/")) return `${siteBase}${trimmed}`;
  return `${cdnBase}/${trimmed}`;
}

export function normalizeEmbeddingVector(values: readonly number[]): number[] {
  let normSq = 0;
  for (const v of values) {
    if (Number.isFinite(v)) normSq += v * v;
  }
  if (normSq <= 0) return values.map(() => 0);
  const inv = 1 / Math.sqrt(normSq);
  return values.map((v) => (Number.isFinite(v) ? Number((v * inv).toFixed(6)) : 0));
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < len; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    na += va * va;
    nb += vb * vb;
  }
  if (na <= 0 || nb <= 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export function mergePreservedHashes(
  frames: readonly RawFrameCatalog["frames"][number][],
  existing: LensFrameIndexDocument | null,
): LensFrameIndexEntry[] {
  const byPath = new Map<string, { dh?: string; ah?: string }>();
  if (existing) {
    for (const item of existing.frames) {
      if (item.dh || item.ah) {
        byPath.set(item.p, { dh: item.dh, ah: item.ah });
      }
    }
  }

  return frames.map((frame) => {
    const prev = byPath.get(frame.p);
    const entry: LensFrameIndexEntry = {
      p: frame.p,
      e: frame.e,
      s: frame.s,
      n: frame.n,
      t: frame.t,
      d: frame.d,
      h: frame.h,
      l: frame.l,
      k: frame.k,
      sa: frame.sa,
    };
    if (frame.f && frame.f.length === 2) {
      entry.f = [frame.f[0], frame.f[1]];
    }
    if (prev?.dh) entry.dh = prev.dh;
    if (prev?.ah) entry.ah = prev.ah;
    return entry;
  });
}

export function formatSiteIndexModule(doc: LensFrameIndexDocument): string {
  const framesLines = doc.frames.map((f) => `    ${JSON.stringify(f)}`).join(",\n");
  const extrasLines = doc.extraVisuals.map((v) => `    ${JSON.stringify(v)}`).join(",\n");
  return [
    "// SPDX-License-Identifier: Apache-2.0",
    "/* oxlint-disable oxc/approx-constant */",
    "// AUTO-GENERATED by `bun scripts/ops/lens-index-visuals.ts --sync-site-index`. Do not edit by hand.",
    'import type { LensFrameIndexDocument } from "@/lib/lens-types";',
    "",
    "export const LENS_FRAME_INDEX: LensFrameIndexDocument = {",
    `  version: ${doc.version},`,
    `  generatedAt: ${JSON.stringify(doc.generatedAt)},`,
    `  frameBase: ${JSON.stringify(doc.frameBase)},`,
    `  totals: ${JSON.stringify(doc.totals)},`,
    "  frames: [",
    framesLines,
    "  ],",
    "  extraVisuals: [",
    extrasLines,
    "  ],",
    "};",
    "",
  ].join("\n");
}

async function loadExistingSiteIndex(
  siteIndexPath: string,
): Promise<LensFrameIndexDocument | null> {
  try {
    const mod = (await import(pathToFileURL(siteIndexPath).href)) as {
      LENS_FRAME_INDEX?: LensFrameIndexDocument;
    };
    return mod.LENS_FRAME_INDEX ?? null;
  } catch {
    return null;
  }
}

export function buildFrameIndexDocument(
  catalog: RawFrameCatalog,
  frames: LensFrameIndexEntry[],
  extraVisuals: LensVisualIndexEntry[],
): LensFrameIndexDocument {
  const withPerceptualHash = frames.filter((f) => Boolean(f.dh && f.ah)).length;
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    frameBase: catalog.base,
    totals: {
      frames: frames.length,
      withPerceptualHash,
      extraVisuals: extraVisuals.length,
    },
    frames,
    extraVisuals,
  };
}

async function computeRemoteVisualSignature(imageUrl: string): Promise<{
  dHash: string;
  aHash: string;
  dominantHex: string;
  hue: number;
  luma: number;
  contrast: number;
  saturation: number;
} | null> {
  try {
    const res = await fetch(imageUrl, { signal: AbortSignal.timeout(12_000) });
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    const bytes = new Uint8Array(arrayBuf);
    const decoded = await decodeRgba(bytes);
    const sig = computeSignatureFromRgba(decoded.data, decoded.width, decoded.height);
    return {
      dHash: sig.dHash,
      aHash: sig.aHash,
      dominantHex: sig.dominantHex,
      hue: sig.hue,
      luma: sig.luma,
      contrast: sig.contrast,
      saturation: sig.saturation,
    };
  } catch {
    return null;
  }
}

async function requestSiglipEmbedding(
  endpoint: string,
  model: string,
  imageUrl: string,
): Promise<number[] | null> {
  try {
    const token =
      process.env.SHENRON_AI_HTTP_TOKEN?.trim() ||
      process.env.SHENRON_LLAMA_API_KEY?.trim() ||
      process.env.SHENRON_ADMIN_TOKEN?.trim();
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (token) headers.authorization = `Bearer ${token}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        input: { image_url: imageUrl },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      data?: Array<{ embedding?: number[] }>;
      embedding?: number[];
    };
    const rawVec = payload.data?.[0]?.embedding ?? payload.embedding;
    if (!Array.isArray(rawVec) || rawVec.length === 0) return null;
    return normalizeEmbeddingVector(rawVec);
  } catch {
    return null;
  }
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = Array.from<R>({ length: items.length });
  let cursor = 0;
  const workers = Array.from(
    { length: Math.min(concurrency, Math.max(1, items.length)) },
    async () => {
      while (cursor < items.length) {
        const idx = cursor++;
        results[idx] = await fn(items[idx] as T, idx);
      }
    },
  );
  await Promise.all(workers);
  return results;
}

const PG_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS bot.lens_visual_index (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  locator TEXT NOT NULL,
  url TEXT NOT NULL,
  image_url TEXT NOT NULL,
  d_hash TEXT,
  a_hash TEXT,
  dominant_hex TEXT NOT NULL,
  hue SMALLINT NOT NULL,
  luma REAL NOT NULL,
  contrast REAL NOT NULL,
  saturation REAL NOT NULL,
  embedding_model TEXT,
  embedding_dim INTEGER NOT NULL DEFAULT 0,
  embedding JSONB,
  indexed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lens_visual_index_kind_idx ON bot.lens_visual_index (kind);
CREATE INDEX IF NOT EXISTS lens_visual_index_d_hash_idx ON bot.lens_visual_index (d_hash) WHERE d_hash IS NOT NULL;
`;

async function queryExtraDbCandidates(
  sql: SQL,
  sources: ReadonlySet<Exclude<LensIndexSource, "all">>,
  limit: number | null,
): Promise<
  Array<{
    id: string;
    kind: LensMatchKind;
    title: string;
    subtitle: string;
    locator: string;
    url: string;
    imageUrl: string;
  }>
> {
  const candidates: Array<{
    id: string;
    kind: LensMatchKind;
    title: string;
    subtitle: string;
    locator: string;
    url: string;
    imageUrl: string;
  }> = [];
  const cap = limit ?? 500;

  if (sources.has("cards")) {
    const rows = await sql<
      Array<{
        slug: string;
        name: string;
        card_number: string;
        front_image_url: string | null;
      }>
    >`
      SELECT slug, name, card_number, front_image_url
      FROM card_catalog_cards
      WHERE status = 'active' AND front_image_url IS NOT NULL
      ORDER BY id DESC
      LIMIT ${cap}
    `;
    for (const r of rows) {
      const imageUrl = resolveMediaUrlForIndex(r.front_image_url);
      if (!imageUrl) continue;
      candidates.push({
        id: `card:${r.slug}`,
        kind: "card",
        title: r.name,
        subtitle: r.card_number,
        locator: `Card · ${r.card_number}`,
        url: `/wiki/cards/${r.slug}`,
        imageUrl,
      });
    }
  }

  if (sources.has("databooks")) {
    const rows = await sql<
      Array<{
        id: number;
        title: string;
        category: string;
        pages: Array<{ number?: number; image?: string }> | null;
      }>
    >`
      SELECT id, title, category, pages
      FROM bot.db_databooks
      WHERE visible = true
      ORDER BY id ASC
      LIMIT ${Math.min(cap, 200)}
    `;
    for (const book of rows) {
      for (const page of book.pages ?? []) {
        if (candidates.length >= cap * 2) break;
        const imageUrl = resolveMediaUrlForIndex(page.image);
        if (!imageUrl) continue;
        const num = Number(page.number) || 1;
        candidates.push({
          id: `databook:${book.id}:p${num}`,
          kind: "databook",
          title: book.title,
          subtitle: book.category,
          locator: `${book.title} · p.${num}`,
          url: `/wiki/databooks/${book.id}?page=${num}`,
          imageUrl,
        });
      }
    }
  }

  if (sources.has("manga")) {
    const rows = await sql<
      Array<{
        id: number;
        series: string;
        chapter_number: number | null;
        title: string;
        pages: string[] | null;
      }>
    >`
      SELECT id, series, chapter_number, title, pages
      FROM bot.db_manga_chapters
      ORDER BY id ASC
      LIMIT ${Math.min(cap, 200)}
    `;
    for (const ch of rows) {
      const pages = Array.isArray(ch.pages) ? ch.pages : [];
      for (let i = 0; i < pages.length; i++) {
        if (candidates.length >= cap * 3) break;
        const imageUrl = resolveMediaUrlForIndex(pages[i]);
        if (!imageUrl) continue;
        const pageNum = i + 1;
        candidates.push({
          id: `manga:${ch.id}:p${pageNum}`,
          kind: "manga",
          title: ch.title || ch.series,
          subtitle: `${ch.series} #${ch.chapter_number ?? ch.id}`,
          locator: `${ch.series} · Ch.${ch.chapter_number ?? ch.id} · p.${pageNum}`,
          url: `/wiki/manga/${ch.id}?page=${pageNum}`,
          imageUrl,
        });
      }
    }
  }

  return candidates;
}

async function main() {
  const opts = parseCliArgs(Bun.argv.slice(2));
  const repoRoot = resolve(import.meta.dir, "../..");
  const catalogPath = resolve(repoRoot, FRAME_CATALOG_REL_PATH);
  const siteIndexPath = resolve(repoRoot, SITE_INDEX_REL_PATH);

  if (!existsSync(catalogPath)) {
    throw new Error(`Missing frame catalog at ${catalogPath}`);
  }
  const catalog = JSON.parse(await readFile(catalogPath, "utf8")) as RawFrameCatalog;
  const existingSiteIndex = existsSync(siteIndexPath)
    ? await loadExistingSiteIndex(siteIndexPath)
    : null;

  const baseFrames = mergePreservedHashes(catalog.frames, existingSiteIndex);
  const extraVisuals = [...(existingSiteIndex?.extraVisuals ?? [])];

  if (opts.dryRun) {
    console.log("[dry-run] Tier 2 Visual Backfill summary:");
    console.log(`  sources: ${Array.from(opts.sources).join(", ")}`);
    console.log(`  catalog frames: ${baseFrames.length}`);
    console.log(`  existing extra visuals: ${extraVisuals.length}`);
    console.log(`  fetch hashes: ${opts.fetchHashes}`);
    console.log(`  embed endpoint: ${opts.embedEndpoint ?? "none"}`);
    if (opts.writePg) console.log(`-- PG schema\n${PG_SCHEMA_SQL}`);
    return;
  }

  const indexedRecords: VisualBackfillRecord[] = [];
  const nowIso = new Date().toISOString();

  if (opts.sources.has("frames")) {
    const targetFrames = opts.limit ? baseFrames.slice(0, opts.limit) : baseFrames;
    if (opts.fetchHashes) {
      const toFetch = opts.rehash ? targetFrames : targetFrames.filter((f) => !f.dh || !f.ah);
      console.log(`[frames] Fetching perceptual hashes for ${toFetch.length} frames...`);
      await mapWithConcurrency(toFetch, opts.concurrency, async (frame) => {
        const url = `${catalog.base}${frame.p}`;
        const sig = await computeRemoteVisualSignature(url);
        if (sig) {
          frame.dh = sig.dHash;
          frame.ah = sig.aHash;
        }
      });
    }

    for (const f of targetFrames) {
      const imageUrl = `${catalog.base}${f.p}`;
      let embedding: number[] | null = null;
      if (opts.embedEndpoint) {
        embedding = await requestSiglipEmbedding(opts.embedEndpoint, opts.embedModel, imageUrl);
      }
      indexedRecords.push({
        id: `anime:${f.s}:${f.n}:${f.t}`,
        kind: "anime",
        title: `${f.s} Ep. ${f.n}`,
        subtitle: `${Math.floor(f.t / 60)}:${String(Math.floor(f.t % 60)).padStart(2, "0")}`,
        locator: `${f.s} · Ep. ${f.n} · ${Math.floor(f.t / 60)}:${String(Math.floor(f.t % 60)).padStart(2, "0")}`,
        url: `/tv?q=${encodeURIComponent(`${f.s} ${f.n}`)}`,
        imageUrl,
        dHash: f.dh ?? null,
        aHash: f.ah ?? null,
        dominantHex: f.d,
        hue: f.h,
        luma: f.l,
        contrast: f.k,
        saturation: f.sa,
        embeddingModel: embedding ? opts.embedModel : null,
        embeddingDim: embedding?.length ?? 0,
        embedding,
        indexedAt: nowIso,
      });
    }
  }

  const needsPg =
    opts.writePg ||
    opts.sources.has("manga") ||
    opts.sources.has("databooks") ||
    opts.sources.has("cards");
  let sql: SQL | null = null;
  if (needsPg) {
    const dbUrl = process.env.DATABASE_URL?.trim();
    if (!dbUrl) {
      console.log(
        "[warn] DATABASE_URL not set; skipping PostgreSQL manga/databooks/cards queries.",
      );
    } else {
      sql = new SQL(dbUrl);
    }
  }

  try {
    if (
      sql &&
      (opts.sources.has("manga") || opts.sources.has("databooks") || opts.sources.has("cards"))
    ) {
      const candidates = await queryExtraDbCandidates(sql, opts.sources, opts.limit);
      console.log(`[db] Processing ${candidates.length} non-frame visual candidates...`);
      await mapWithConcurrency(candidates, opts.concurrency, async (item) => {
        const sig = opts.fetchHashes ? await computeRemoteVisualSignature(item.imageUrl) : null;
        if (!sig) return;
        const embedding = opts.embedEndpoint
          ? await requestSiglipEmbedding(opts.embedEndpoint, opts.embedModel, item.imageUrl)
          : null;
        const rec: VisualBackfillRecord = {
          ...item,
          dHash: sig.dHash,
          aHash: sig.aHash,
          dominantHex: sig.dominantHex,
          hue: sig.hue,
          luma: sig.luma,
          contrast: sig.contrast,
          saturation: sig.saturation,
          embeddingModel: embedding ? opts.embedModel : null,
          embeddingDim: embedding?.length ?? 0,
          embedding,
          indexedAt: nowIso,
        };
        indexedRecords.push(rec);
        if (!extraVisuals.some((ev) => ev.id === item.id)) {
          extraVisuals.push({
            id: item.id,
            kind: item.kind,
            title: item.title,
            subtitle: item.subtitle,
            locator: item.locator,
            url: item.url,
            imageUrl: item.imageUrl,
            dHash: sig.dHash,
            aHash: sig.aHash,
            dominantHex: sig.dominantHex,
            hue: sig.hue,
            luma: sig.luma,
            contrast: sig.contrast,
            saturation: sig.saturation,
          });
        }
      });
    }

    if (sql && opts.writePg) {
      await sql.unsafe(PG_SCHEMA_SQL);
      for (const rec of indexedRecords) {
        await sql`
          INSERT INTO bot.lens_visual_index (
            id, kind, title, subtitle, locator, url, image_url,
            d_hash, a_hash, dominant_hex, hue, luma, contrast, saturation,
            embedding_model, embedding_dim, embedding, indexed_at
          ) VALUES (
            ${rec.id}, ${rec.kind}, ${rec.title}, ${rec.subtitle}, ${rec.locator}, ${rec.url}, ${rec.imageUrl},
            ${rec.dHash}, ${rec.aHash}, ${rec.dominantHex}, ${rec.hue}, ${rec.luma}, ${rec.contrast}, ${rec.saturation},
            ${rec.embeddingModel}, ${rec.embeddingDim}, ${rec.embedding ? JSON.stringify(rec.embedding) : null}::jsonb, ${rec.indexedAt}::timestamptz
          )
          ON CONFLICT (id) DO UPDATE SET
            d_hash = COALESCE(EXCLUDED.d_hash, bot.lens_visual_index.d_hash),
            a_hash = COALESCE(EXCLUDED.a_hash, bot.lens_visual_index.a_hash),
            dominant_hex = EXCLUDED.dominant_hex,
            hue = EXCLUDED.hue,
            luma = EXCLUDED.luma,
            contrast = EXCLUDED.contrast,
            saturation = EXCLUDED.saturation,
            embedding_model = COALESCE(EXCLUDED.embedding_model, bot.lens_visual_index.embedding_model),
            embedding_dim = CASE WHEN EXCLUDED.embedding_dim > 0 THEN EXCLUDED.embedding_dim ELSE bot.lens_visual_index.embedding_dim END,
            embedding = COALESCE(EXCLUDED.embedding, bot.lens_visual_index.embedding),
            indexed_at = EXCLUDED.indexed_at
        `;
      }
      console.log(`[pg] Upserted ${indexedRecords.length} visual index records.`);
    }
  } finally {
    if (sql) await sql.close();
  }

  if (opts.syncSiteIndex) {
    const doc = buildFrameIndexDocument(catalog, baseFrames, extraVisuals);
    await mkdir(dirname(siteIndexPath), { recursive: true });
    await writeFile(siteIndexPath, formatSiteIndexModule(doc), "utf8");
    console.log(
      `[site-index] Wrote ${siteIndexPath} (${doc.totals.frames} frames, ${doc.totals.withPerceptualHash} hashed, ${doc.totals.extraVisuals} extra visuals).`,
    );
  }

  if (indexedRecords.length > 0 && !opts.syncSiteIndex) {
    const outAbs = resolve(repoRoot, opts.outPath);
    await mkdir(dirname(outAbs), { recursive: true });
    await writeFile(outAbs, `${indexedRecords.map((r) => JSON.stringify(r)).join("\n")}\n`, "utf8");
    console.log(`[out] Wrote ${indexedRecords.length} visual index rows to ${outAbs}.`);
  }
}

if (import.meta.main) {
  await main();
}
