// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { searchCommunityMembers } from "@/lib/community-db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? "";
  const limit = Number(req.nextUrl.searchParams.get("limit") ?? 10);
  const members = await searchCommunityMembers(q, Number.isFinite(limit) ? limit : 10);
  return NextResponse.json(
    { ok: true, members },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}
