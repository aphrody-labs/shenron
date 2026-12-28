// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { getLeaderboard } from "@/lib/ryoki-arena/db-core";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const leaderboard = await getLeaderboard();
    return NextResponse.json(
      { ok: true, leaderboard },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    console.error("[ryoki-arena/leaderboard] GET failed:", err);
    return NextResponse.json(
      { ok: false, error: "server_error", leaderboard: [] },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
