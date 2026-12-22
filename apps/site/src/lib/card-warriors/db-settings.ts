// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { ensureCardWarriorsSchema, num, parseJson, rowsOf } from "./db-core";
import {
  AUDIO_SLOTS,
  DEFAULT_GAME_SETTINGS,
  sanitizeGameSettings,
  type AudioSlot,
  type CwGameSettings,
} from "./game-settings";
import { applyGameSettingsRuntime } from "./game-settings-runtime";

const SETTINGS_KEY = "game";
const CACHE_TTL_MS = 10_000;
const MAX_AUDIO_BYTES = 1_500_000;
const AUDIO_MIME_RE = /^audio\/(mpeg|mp3|ogg|wav|x-wav|webm|aac|mp4|x-m4a)$/;

let cached: { value: CwGameSettings; at: number } | null = null;

/**
 * Loads the admin game settings (10 s per-isolate cache) and applies them to the in-memory
 * rules so every server code path (PvP engine, forge, boosters, rewards) uses the same values.
 */
export async function getGameSettings(force = false): Promise<CwGameSettings> {
  const now = Date.now();
  if (!force && cached && now - cached.at < CACHE_TTL_MS) return cached.value;
  try {
    await ensureCardWarriorsSchema();
    const res = await db.execute(sql`
      SELECT value FROM public.card_warriors_settings WHERE key = ${SETTINGS_KEY} LIMIT 1
    `);
    const row = rowsOf<{ value: unknown }>(res)[0];
    const value = sanitizeGameSettings(parseJson<unknown>(row?.value, {}));
    applyGameSettingsRuntime(value);
    cached = { value, at: now };
    return value;
  } catch {
    const fallback = cached?.value ?? DEFAULT_GAME_SETTINGS;
    applyGameSettingsRuntime(fallback);
    return fallback;
  }
}

export async function saveGameSettings(
  patch: unknown,
  updatedBy: string | null,
): Promise<CwGameSettings> {
  await ensureCardWarriorsSchema();
  const current = await getGameSettings(true);
  const incoming = (patch && typeof patch === "object" ? patch : {}) as Record<string, unknown>;
  // Audio slot metadata is owned by the upload endpoints, never by the generic settings form
  const merged = sanitizeGameSettings({
    ...current,
    ...incoming,
    audio: {
      ...current.audio,
      ...(incoming.audio as object | undefined),
      slots: current.audio.slots,
    },
  });
  await db.execute(sql`
    INSERT INTO public.card_warriors_settings (key, value, updated_by)
    VALUES (${SETTINGS_KEY}, ${JSON.stringify(merged)}::jsonb, ${updatedBy})
    ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP
  `);
  cached = { value: merged, at: Date.now() };
  applyGameSettingsRuntime(merged);
  return merged;
}

export function isAudioSlot(raw: string): raw is AudioSlot {
  return (AUDIO_SLOTS as readonly string[]).includes(raw);
}

/** Stores an uploaded sound / music file for a slot (base64 in DB, max 1.5 MB). */
export async function saveAudioAsset(params: {
  slot: AudioSlot;
  mime: string;
  bytes: Uint8Array;
  updatedBy: string | null;
}): Promise<{ ok: true; settings: CwGameSettings } | { ok: false; error: string }> {
  if (!AUDIO_MIME_RE.test(params.mime)) return { ok: false, error: "invalid_audio_format" };
  if (params.bytes.length === 0 || params.bytes.length > MAX_AUDIO_BYTES) {
    return { ok: false, error: "audio_too_large" };
  }
  await ensureCardWarriorsSchema();
  const base64 = Buffer.from(params.bytes).toString("base64");
  await db.execute(sql`
    INSERT INTO public.card_warriors_audio_assets (slot, mime, data, size_bytes, updated_by)
    VALUES (${params.slot}, ${params.mime}, ${base64}, ${params.bytes.length}, ${params.updatedBy})
    ON CONFLICT (slot) DO UPDATE
      SET mime = EXCLUDED.mime, data = EXCLUDED.data, size_bytes = EXCLUDED.size_bytes,
          updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP
  `);
  const current = await getGameSettings(true);
  const nextSlots = {
    ...current.audio.slots,
    [params.slot]: { version: Date.now(), mime: params.mime, sizeBytes: params.bytes.length },
  };
  const next = sanitizeGameSettings({ ...current, audio: { ...current.audio, slots: nextSlots } });
  await db.execute(sql`
    INSERT INTO public.card_warriors_settings (key, value, updated_by)
    VALUES (${SETTINGS_KEY}, ${JSON.stringify(next)}::jsonb, ${params.updatedBy})
    ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP
  `);
  cached = { value: next, at: Date.now() };
  return { ok: true, settings: next };
}

export async function deleteAudioAsset(
  slot: AudioSlot,
  updatedBy: string | null,
): Promise<CwGameSettings> {
  await ensureCardWarriorsSchema();
  await db.execute(sql`DELETE FROM public.card_warriors_audio_assets WHERE slot = ${slot}`);
  const current = await getGameSettings(true);
  const nextSlots = { ...current.audio.slots };
  delete nextSlots[slot];
  const next = sanitizeGameSettings({ ...current, audio: { ...current.audio, slots: nextSlots } });
  await db.execute(sql`
    INSERT INTO public.card_warriors_settings (key, value, updated_by)
    VALUES (${SETTINGS_KEY}, ${JSON.stringify(next)}::jsonb, ${updatedBy})
    ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = CURRENT_TIMESTAMP
  `);
  cached = { value: next, at: Date.now() };
  return next;
}

export async function getAudioAssetBinary(
  slot: AudioSlot,
): Promise<{ mime: string; bytes: Uint8Array } | null> {
  await ensureCardWarriorsSchema();
  const res = await db.execute(sql`
    SELECT mime, data, size_bytes FROM public.card_warriors_audio_assets WHERE slot = ${slot} LIMIT 1
  `);
  const row = rowsOf<{ mime: string; data: string; size_bytes: number }>(res)[0];
  if (!row || num(row.size_bytes, 0) <= 0) return null;
  return { mime: row.mime, bytes: new Uint8Array(Buffer.from(row.data, "base64")) };
}
