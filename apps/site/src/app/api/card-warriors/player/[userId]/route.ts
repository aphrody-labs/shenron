// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { getPublicPlayerProfile } from "@/lib/card-warriors/db-players";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ userId: string }> },
): Promise<Response> {
  const { userId } = await context.params;
  const profile = await getPublicPlayerProfile(userId);
  if (!profile) {
    return NextResponse.json({ ok: false, error: "player_not_found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, profile }, { headers: { "cache-control": "no-store" } });
}
