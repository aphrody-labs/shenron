// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/session";
import {
  deleteAudioAsset,
  isAudioSlot,
  MAX_AUDIO_BYTES,
  saveAudioAsset,
} from "@/lib/card-warriors/db-settings";

export const dynamic = "force-dynamic";

const ALLOWED_MIMES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/ogg",
  "audio/wav",
  "audio/x-wav",
  "audio/webm",
  "audio/aac",
  "audio/mp4",
  "audio/x-m4a",
  "audio/flac",
  "audio/x-flac",
]);

/** Detects the real audio container from magic bytes (supporting MP3 padding & FLAC). */
function sniffAudioMime(b: Uint8Array, declaredType?: string): string | null {
  if (b.length < 12) return null;
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 3) === "ID3") return "audio/mpeg";
  if (ascii(0, 4) === "fLaC") return "audio/flac";
  if (ascii(0, 4) === "OggS") return "audio/ogg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return "audio/wav";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "audio/webm";
  if (ascii(4, 8) === "ftyp") return "audio/mp4";
  // Check MPEG/ADTS sync at start or after up to 64 leading zero padding bytes
  for (let i = 0; i < Math.min(64, b.length - 2); i++) {
    if (b[i] === 0xff && (b[i + 1]! & 0xe0) === 0xe0) {
      return (b[i + 1]! & 0x06) === 0 ? "audio/aac" : "audio/mpeg";
    }
    if (b[i] !== 0x00) break;
  }
  const cleanDeclared = (declaredType || "").split(";")[0]!.trim().toLowerCase();
  if (ALLOWED_MIMES.has(cleanDeclared)) {
    return cleanDeclared === "audio/mp3" ? "audio/mpeg" : cleanDeclared;
  }
  return null;
}

export async function POST(req: NextRequest): Promise<Response> {
  const admin = await requireAdmin();
  try {
    const form = await req.formData();
    const slot = String(form.get("slot") ?? "");
    const file = form.get("file");
    if (!isAudioSlot(slot)) {
      return NextResponse.json({ ok: false, error: "invalid_slot" }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ ok: false, error: "missing_file" }, { status: 400 });
    }
    if (file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json({ ok: false, error: "audio_too_large" }, { status: 400 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = sniffAudioMime(bytes, file.type);
    if (!mime) {
      return NextResponse.json({ ok: false, error: "invalid_audio_format" }, { status: 400 });
    }
    const res = await saveAudioAsset({
      slot,
      mime,
      bytes,
      updatedBy: admin.user?.username ?? admin.discordId ?? admin.sessionUserId ?? null,
    });
    return NextResponse.json(res, {
      status: res.ok ? 200 : 400,
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "audio_save_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

export async function DELETE(req: NextRequest): Promise<Response> {
  const admin = await requireAdmin();
  try {
    const slot = new URL(req.url).searchParams.get("slot") ?? "";
    if (!isAudioSlot(slot)) {
      return NextResponse.json({ ok: false, error: "invalid_slot" }, { status: 400 });
    }
    const settings = await deleteAudioAsset(
      slot,
      admin.user?.username ?? admin.discordId ?? admin.sessionUserId ?? null,
    );
    return NextResponse.json({ ok: true, settings }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "audio_delete_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
