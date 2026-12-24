// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/session";
import {
  deleteMediaAsset,
  isMediaKind,
  MAX_MEDIA_BYTES,
  sanitizeMediaKey,
  saveMediaAsset,
} from "@/lib/card-warriors/db-media";

export const dynamic = "force-dynamic";

function sniffImageMime(b: Uint8Array): string | null {
  if (b.length < 12) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return "image/gif";
  if (
    b[0] === 0x52 &&
    b[1] === 0x49 &&
    b[2] === 0x46 &&
    b[3] === 0x46 &&
    b[8] === 0x57 &&
    b[9] === 0x45 &&
    b[10] === 0x42 &&
    b[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export async function POST(req: NextRequest): Promise<Response> {
  const admin = await requireAdmin();
  try {
    const form = await req.formData();
    const kindRaw = String(form.get("kind") ?? "");
    const key = sanitizeMediaKey(String(form.get("key") ?? ""));
    const file = form.get("file");
    if (!isMediaKind(kindRaw) || !key) {
      return NextResponse.json({ ok: false, error: "invalid_target" }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ ok: false, error: "missing_file" }, { status: 400 });
    }
    if (file.size > MAX_MEDIA_BYTES) {
      return NextResponse.json({ ok: false, error: "image_too_large" }, { status: 400 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = sniffImageMime(bytes);
    if (!mime) {
      return NextResponse.json({ ok: false, error: "invalid_image_format" }, { status: 400 });
    }
    const saved = await saveMediaAsset({
      kind: kindRaw,
      key,
      mime,
      bytes,
      updatedBy: admin.user?.username ?? admin.discordId ?? admin.sessionUserId ?? null,
    });
    return NextResponse.json(saved, {
      status: saved.ok ? 200 : 400,
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "media_upload_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

export async function DELETE(req: NextRequest): Promise<Response> {
  await requireAdmin();
  try {
    const sp = req.nextUrl.searchParams;
    const kindRaw = sp.get("kind") ?? "";
    const key = sanitizeMediaKey(sp.get("key") ?? "");
    if (!isMediaKind(kindRaw) || !key) {
      return NextResponse.json({ ok: false, error: "invalid_target" }, { status: 400 });
    }
    await deleteMediaAsset(kindRaw, key);
    return NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "media_delete_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
