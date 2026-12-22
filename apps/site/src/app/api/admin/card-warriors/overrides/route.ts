// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/session";
import {
  deleteCardOverrideAdmin,
  listCardOverrides,
  saveCardOverrideAdmin,
  type CustomCardInput,
} from "@/lib/card-warriors/db-extras";

export const dynamic = "force-dynamic";

const DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export async function GET(): Promise<Response> {
  await requireAdmin();
  const overrides = await listCardOverrides();
  return NextResponse.json({ ok: true, overrides }, { headers: { "cache-control": "no-store" } });
}

export async function PUT(req: NextRequest): Promise<Response> {
  const admin = await requireAdmin();
  try {
    const body = (await req.json().catch(() => ({}))) as {
      cardId?: number;
      patch?: CustomCardInput;
      imageData?: string | null;
      clearImage?: boolean;
    };
    const cardId = Math.trunc(Number(body.cardId));
    if (!Number.isFinite(cardId) || cardId <= 0 || cardId >= 90_000 || !body.patch) {
      return NextResponse.json({ ok: false, error: "invalid_request" }, { status: 400 });
    }
    const imageData =
      typeof body.imageData === "string" &&
      DATA_IMAGE_RE.test(body.imageData) &&
      body.imageData.length <= 2_400_000
        ? body.imageData
        : null;
    const res = await saveCardOverrideAdmin({
      cardId,
      patch: body.patch,
      imageData,
      clearImage: Boolean(body.clearImage),
      updatedBy: admin.user?.username ?? admin.discordId ?? admin.sessionUserId ?? null,
    });
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  } catch (err) {
    const code = err instanceof Error ? err.message : "invalid_request";
    return NextResponse.json({ ok: false, error: code }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest): Promise<Response> {
  await requireAdmin();
  const cardId = Math.trunc(Number(new URL(req.url).searchParams.get("cardId")));
  if (!Number.isFinite(cardId) || cardId <= 0 || cardId >= 90_000) {
    return NextResponse.json({ ok: false, error: "invalid_id" }, { status: 400 });
  }
  const ok = await deleteCardOverrideAdmin(cardId);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
