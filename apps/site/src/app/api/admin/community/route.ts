// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { isAdminOrToken } from "@/lib/admin-guard";
import { DEFAULT_COMMUNITY_CONFIG, sanitizeCommunityConfig } from "@/lib/community";
import { readCommunityConfig, writeCommunityConfig } from "@/lib/community-db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const config = await readCommunityConfig();
  return NextResponse.json(
    { ok: true, config },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}

export async function PUT(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as { config?: unknown };
  const next = sanitizeCommunityConfig(body.config ?? body);
  const saved = await writeCommunityConfig(next);
  return NextResponse.json({ ok: true, config: saved }, { status: 200 });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminOrToken(req))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as { action?: string };
  if (body.action === "reset") {
    const saved = await writeCommunityConfig(DEFAULT_COMMUNITY_CONFIG);
    return NextResponse.json({ ok: true, config: saved }, { status: 200 });
  }
  return NextResponse.json({ ok: false, error: "Action inconnue" }, { status: 400 });
}
