// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/session";
import { getAdminStudioOverview } from "@/lib/card-warriors/db-admin-overview";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  await requireAdmin();
  try {
    const overview = await getAdminStudioOverview();
    return NextResponse.json({ ok: true, overview }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: "overview_load_failed",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
