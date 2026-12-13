// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { readCommunityHubData, readMemberCommunityState } from "@/lib/community-db";

export const dynamic = "force-dynamic";

export async function GET() {
  const [hub, session] = await Promise.all([
    readCommunityHubData(),
    getSessionUser().catch(() => null),
  ]);
  const member = session?.discordId
    ? await readMemberCommunityState(session.discordId).catch(() => null)
    : null;

  return NextResponse.json(
    {
      ok: true,
      hub,
      member,
    },
    {
      status: 200,
      headers: { "cache-control": "no-store" },
    },
  );
}
