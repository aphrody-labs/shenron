// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { ensureCardWarriorsSchema, num, rowsOf } from "./db-core";

export type MediaAssetKind = "ai" | "achievement";
export const MAX_MEDIA_BYTES = 1_500_000;
const IMAGE_MIME_RE = /^image\/(png|jpeg|webp|gif)$/;

let mediaTableReady: Promise<void> | null = null;

async function ensureMediaTable(): Promise<void> {
  if (!mediaTableReady) {
    mediaTableReady = (async () => {
      await ensureCardWarriorsSchema();
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.card_warriors_media_assets (
          kind TEXT NOT NULL,
          key TEXT NOT NULL,
          mime TEXT NOT NULL,
          data TEXT NOT NULL,
          size_bytes INTEGER NOT NULL,
          updated_by TEXT,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (kind, key)
        )
      `);
    })().catch((err) => {
      mediaTableReady = null;
      throw err;
    });
  }
  await mediaTableReady;
}

export function isMediaKind(raw: string): raw is MediaAssetKind {
  return raw === "ai" || raw === "achievement";
}

export function sanitizeMediaKey(raw: string): string | null {
  const clean = raw.trim().toLowerCase();
  if (!/^[a-z0-9_-]{1,64}$/.test(clean)) return null;
  return clean;
}

export async function saveMediaAsset(params: {
  kind: MediaAssetKind;
  key: string;
  mime: string;
  bytes: Uint8Array;
  updatedBy: string | null;
}): Promise<{ ok: true; url: string; version: number } | { ok: false; error: string }> {
  if (!IMAGE_MIME_RE.test(params.mime)) return { ok: false, error: "invalid_image_format" };
  if (params.bytes.length === 0 || params.bytes.length > MAX_MEDIA_BYTES) {
    return { ok: false, error: "image_too_large" };
  }
  await ensureMediaTable();
  const base64 = Buffer.from(params.bytes).toString("base64");
  const version = Date.now();
  await db.execute(sql`
    INSERT INTO public.card_warriors_media_assets (kind, key, mime, data, size_bytes, updated_by, updated_at)
    VALUES (${params.kind}, ${params.key}, ${params.mime}, ${base64}, ${params.bytes.length}, ${params.updatedBy}, CURRENT_TIMESTAMP)
    ON CONFLICT (kind, key) DO UPDATE
      SET mime = EXCLUDED.mime, data = EXCLUDED.data, size_bytes = EXCLUDED.size_bytes,
          updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP
  `);
  return {
    ok: true,
    version,
    url: `/api/card-warriors/media/${encodeURIComponent(params.kind)}/${encodeURIComponent(params.key)}?v=${version}`,
  };
}

export async function deleteMediaAsset(kind: MediaAssetKind, key: string): Promise<void> {
  await ensureMediaTable();
  await db.execute(sql`
    DELETE FROM public.card_warriors_media_assets
    WHERE kind = ${kind} AND key = ${key}
  `);
}

export async function getMediaAssetBinary(
  kind: MediaAssetKind,
  key: string,
): Promise<{ mime: string; bytes: Uint8Array } | null> {
  await ensureMediaTable();
  const res = await db.execute(sql`
    SELECT mime, data, size_bytes, clock_timestamp() AS _fresh
    FROM public.card_warriors_media_assets
    WHERE kind = ${kind} AND key = ${key}
    LIMIT 1
  `);
  const row = rowsOf<{ mime: string; data: string; size_bytes: number }>(res)[0];
  if (!row || num(row.size_bytes, 0) <= 0) return null;
  return { mime: row.mime, bytes: new Uint8Array(Buffer.from(row.data, "base64")) };
}
