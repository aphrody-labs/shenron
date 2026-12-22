// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/session";
import { deleteAudioAsset, isAudioSlot, saveAudioAsset } from "@/lib/card-warriors/db-settings";

export const dynamic = "force-dynamic";

/** Detects the real audio container from magic bytes (never trusts the client MIME type). */
function sniffAudioMime(b: Uint8Array): string | null {
  if (b.length < 12) return null;
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 3) === "ID3") return "audio/mpeg";
  if (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0) {
    // MPEG audio frame sync (MP3) or ADTS AAC
    return (b[1]! & 0x06) === 0 ? "audio/aac" : "audio/mpeg";
  }
  if (ascii(0, 4) === "OggS") return "audio/ogg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return "audio/wav";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "audio/webm";
  if (ascii(4, 8) === "ftyp") return "audio/mp4";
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
    if (file.size > 1_500_000) {
      return NextResponse.json({ ok: false, error: "audio_too_large" }, { status: 400 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = sniffAudioMime(bytes);
    if (!mime) {
      return NextResponse.json({ ok: false, error: "invalid_audio_format" }, { status: 400 });
    }
    const res = await saveAudioAsset({
      slot,
      mime,
      bytes,
      updatedBy: admin.user?.username ?? admin.discordId ?? admin.sessionUserId ?? null,
    });
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_request" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest): Promise<Response> {
  const admin = await requireAdmin();
  const slot = new URL(req.url).searchParams.get("slot") ?? "";
  if (!isAudioSlot(slot)) {
    return NextResponse.json({ ok: false, error: "invalid_slot" }, { status: 400 });
  }
  const settings = await deleteAudioAsset(
    slot,
    admin.user?.username ?? admin.discordId ?? admin.sessionUserId ?? null,
  );
  return NextResponse.json({ ok: true, settings });
}
