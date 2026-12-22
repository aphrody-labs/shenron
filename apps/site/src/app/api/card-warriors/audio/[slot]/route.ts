// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getAudioAssetBinary, isAudioSlot } from "@/lib/card-warriors/db-settings";

export const dynamic = "force-dynamic";

/** Public, versioned (`?v=`) delivery of the admin-uploaded Card Warriors sounds and music. */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slot: string }> },
): Promise<Response> {
  const { slot } = await context.params;
  if (!isAudioSlot(slot)) return new NextResponse("Not Found", { status: 404 });
  const asset = await getAudioAssetBinary(slot);
  if (!asset) return new NextResponse("Not Found", { status: 404 });
  return new Response(Buffer.from(asset.bytes), {
    status: 200,
    headers: {
      "content-type": asset.mime,
      "cache-control": "public, max-age=86400, stale-while-revalidate=604800",
      "x-content-type-options": "nosniff",
    },
  });
}
