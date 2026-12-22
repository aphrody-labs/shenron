// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { CARD_BY_ID } from "@/lib/card-warriors/catalog";
import { getCardOwners } from "@/lib/card-warriors/db-core";
import { getCardPriceHistory } from "@/lib/card-warriors/db-extras";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ cardId: string }> },
): Promise<Response> {
  const { cardId } = await context.params;
  const id = Number(cardId);
  if (!Number.isInteger(id) || !CARD_BY_ID.has(id)) {
    return NextResponse.json({ ok: false, error: "invalid_card_id" }, { status: 400 });
  }
  const summary = await getCardOwners(id);
  const priceStats = await getCardPriceHistory(id);
  return NextResponse.json(
    { ok: true, ...summary, priceStats },
    { headers: { "cache-control": "no-store" } },
  );
}
