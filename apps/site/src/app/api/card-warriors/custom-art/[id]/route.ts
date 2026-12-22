// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getCustomCardImageBinary } from "@/lib/card-warriors/db-extras";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await context.params;
  const cardId = Math.trunc(Number(id));
  if (!Number.isFinite(cardId) || cardId < 90_000) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const art = await getCustomCardImageBinary(cardId);
  if (!art) {
    return new NextResponse("Not Found", { status: 404 });
  }
  if ("redirectUrl" in art) {
    return new Response(null, {
      status: 302,
      headers: {
        location: art.redirectUrl,
        "cache-control": "public, max-age=300",
      },
    });
  }

  return new Response(Buffer.from(art.bytes), {
    status: 200,
    headers: {
      "content-type": art.mime,
      "cache-control": "public, max-age=300, stale-while-revalidate=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
