// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getCardOverrideArtBinary } from "@/lib/card-warriors/db-extras";

export const dynamic = "force-dynamic";

/** Admin-uploaded replacement artwork for an official card (versioned with `?v=`). */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await context.params;
  const cardId = Math.trunc(Number(id));
  if (!Number.isFinite(cardId) || cardId <= 0 || cardId >= 90_000) {
    return new NextResponse("Not Found", { status: 404 });
  }
  const art = await getCardOverrideArtBinary(cardId);
  if (!art) return new NextResponse("Not Found", { status: 404 });
  return new Response(Buffer.from(art.bytes), {
    status: 200,
    headers: {
      "content-type": art.mime,
      "cache-control": "public, max-age=300, stale-while-revalidate=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
