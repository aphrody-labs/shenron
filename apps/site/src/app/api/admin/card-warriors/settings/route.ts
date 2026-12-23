// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/session";
import { getGameSettings, saveGameSettings } from "@/lib/card-warriors/db-settings";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  await requireAdmin();
  try {
    const settings = await getGameSettings(true);
    return NextResponse.json({ ok: true, settings }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "settings_load_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

export async function PUT(req: NextRequest): Promise<Response> {
  const admin = await requireAdmin();
  try {
    const body = (await req.json().catch(() => null)) as { settings?: unknown } | null;
    if (!body || typeof body.settings !== "object" || body.settings === null) {
      return NextResponse.json({ ok: false, error: "invalid_request" }, { status: 400 });
    }
    const settings = await saveGameSettings(
      body.settings,
      admin.user?.username ?? admin.discordId ?? admin.sessionUserId ?? null,
    );
    return NextResponse.json({ ok: true, settings }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "settings_save_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
