// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import { recordSoloMatchResult } from "@/lib/card-warriors/db-pvp";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    difficulty?: "easy" | "normal" | "hard";
    won?: boolean;
  };
  const difficulty =
    body.difficulty === "hard" ? "hard" : body.difficulty === "normal" ? "normal" : "easy";
  const res = await recordSoloMatchResult({
    actor,
    difficulty,
    won: Boolean(body.won),
  });
  return NextResponse.json(res, { status: 200 });
}
