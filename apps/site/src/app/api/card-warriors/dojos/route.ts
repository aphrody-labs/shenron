// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { actorFromSession } from "@/lib/card-warriors/db-core";
import { claimWeeklyDojoChest, getDojoStatus, joinDojo } from "@/lib/card-warriors/db-dojos";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const session = await getSessionUser().catch(() => null);
    const actor = actorFromSession(session);
    const status = await getDojoStatus(actor?.userId ?? null, actor?.discordId ?? null);
    return NextResponse.json({ ok: true, status }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "dojo_load_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const session = await getSessionUser().catch(() => null);
  const actor = actorFromSession(session);
  if (!actor) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as {
    action?: "join" | "claim";
    dojoId?: string;
  };
  if (body.action === "claim") {
    const res = await claimWeeklyDojoChest(actor);
    return NextResponse.json(res, {
      status: res.ok ? 200 : 400,
      headers: { "cache-control": "no-store" },
    });
  }
  const res = await joinDojo(actor, String(body.dojoId ?? ""));
  return NextResponse.json(res, {
    status: res.ok ? 200 : res.error === "locked_to_race_role" ? 409 : 400,
    headers: { "cache-control": "no-store" },
  });
}
