// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { getMediaAssetBinary, isMediaKind, sanitizeMediaKey } from "@/lib/card-warriors/db-media";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ kind: string; key: string }> },
): Promise<Response> {
  const { kind, key: rawKey } = await context.params;
  const key = sanitizeMediaKey(rawKey);
  if (!isMediaKind(kind) || !key) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }
  const asset = await getMediaAssetBinary(kind, key);
  if (!asset) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }
  return new Response(Buffer.from(asset.bytes), {
    status: 200,
    headers: {
      "content-type": asset.mime,
      "cache-control": "public, max-age=300",
    },
  });
}
