// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { listCardMediaCatalog, readStudioStateFromDb } from "@/lib/profile-card-studio-db";

export const dynamic = "force-dynamic";

/**
 * Public catalog of purchasable episode screens, databook covers, and manga volume covers.
 * Used by `/shop` so visitors can browse the entire media archive even before logging in.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const rawKind = sp.get("kind") ?? "all";
  const kind: "all" | "episode" | "databook" | "manga" | "owned" =
    rawKind === "episode" || rawKind === "databook" || rawKind === "manga" || rawKind === "owned"
      ? rawKind
      : "all";
  const series = (sp.get("series") ?? "").trim().slice(0, 24);
  const query = (sp.get("q") ?? "").trim().slice(0, 80);
  const limit = Math.min(120, Math.max(12, Number(sp.get("limit") ?? 48) || 48));
  const offset = Math.max(0, Number(sp.get("offset") ?? 0) || 0);

  const me = await getSessionUser().catch(() => null);
  let ownedKeys = new Set<string>();
  if (me?.discordId) {
    const st = await readStudioStateFromDb(me.discordId).catch(() => null);
    if (st) {
      ownedKeys = new Set(st.owned.filter((it) => it.type === "card_media").map((it) => it.key));
    }
  }

  const items = await listCardMediaCatalog({
    ownedKeys,
    kind: kind === "owned" && !me?.discordId ? "all" : kind,
    series,
    query,
    limit,
    offset,
  });

  return NextResponse.json(
    { items, offset, limit, hasMore: items.length >= Math.min(12, limit) },
    { headers: { "cache-control": "public, max-age=30" } },
  );
}
