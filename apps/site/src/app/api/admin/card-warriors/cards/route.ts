// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/session";
import {
  createCustomCardAdmin,
  deleteCustomCardAdmin,
  listCustomCards,
  updateCustomCardAdmin,
  type CustomCardInput,
} from "@/lib/card-warriors/db-extras";

export const dynamic = "force-dynamic";

function sniffImageMime(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // GIF: 47 49 46 38
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return "image/gif";
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

async function parseCardRequest(req: NextRequest): Promise<{
  id?: number;
  payload: CustomCardInput;
}> {
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("multipart/form-data")) {
    const form = await req.formData();
    const rawMeta = form.get("meta");
    const meta = (typeof rawMeta === "string" ? JSON.parse(rawMeta) : {}) as CustomCardInput & {
      id?: number;
    };
    const file = form.get("image");
    if (file instanceof File && file.size > 0) {
      if (file.size > 1_800_000) {
        throw new Error("image_too_large");
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const mime = sniffImageMime(bytes);
      if (!mime) {
        throw new Error("invalid_image_format");
      }
      meta.imageData = `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
    }
    return { id: meta.id, payload: meta };
  }
  const body = (await req.json().catch(() => ({}))) as CustomCardInput & { id?: number };
  return { id: body.id, payload: body };
}

export async function GET(): Promise<Response> {
  await requireAdmin();
  const cards = await listCustomCards();
  return NextResponse.json({ ok: true, cards }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<Response> {
  const admin = await requireAdmin();
  try {
    const { payload } = await parseCardRequest(req);
    const res = await createCustomCardAdmin({
      ...payload,
      createdBy: admin.user?.username ?? admin.discordId ?? admin.sessionUserId,
    });
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  } catch (err) {
    const code = err instanceof Error ? err.message : "invalid_request";
    return NextResponse.json({ ok: false, error: code }, { status: 400 });
  }
}

export async function PUT(req: NextRequest): Promise<Response> {
  await requireAdmin();
  try {
    const { id, payload } = await parseCardRequest(req);
    const cardId = Math.trunc(Number(id));
    if (!Number.isFinite(cardId) || cardId < 90_000) {
      return NextResponse.json({ ok: false, error: "invalid_id" }, { status: 400 });
    }
    const res = await updateCustomCardAdmin(cardId, payload);
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  } catch (err) {
    const code = err instanceof Error ? err.message : "invalid_request";
    return NextResponse.json({ ok: false, error: code }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest): Promise<Response> {
  await requireAdmin();
  const id = Math.trunc(Number(new URL(req.url).searchParams.get("id")));
  if (!Number.isFinite(id) || id < 90_000) {
    return NextResponse.json({ ok: false, error: "invalid_id" }, { status: 400 });
  }
  const ok = await deleteCustomCardAdmin(id);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
