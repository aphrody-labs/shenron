// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { isAdminOrToken } from "@/lib/admin-guard";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await isAdminOrToken(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const base = (
    env.SHENRON_HOST_URL?.trim() ||
    env.SHENRON_API_URL?.trim() ||
    "https://api.dragonballfr.com"
  ).replace(/\/+$/, "");
  const token = env.SHENRON_ADMIN_TOKEN?.trim() || process.env.SHENRON_API_ADMIN_TOKEN?.trim();
  if (!token) {
    return NextResponse.json({ error: "admin_token_unconfigured" }, { status: 503 });
  }
  try {
    const upstream = await fetch(`${base}/api/v1/admin/status`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    });
    if (!upstream.ok) {
      return NextResponse.json({ error: `upstream_${upstream.status}` }, { status: 502 });
    }
    const payload = await upstream.json();
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "upstream_unreachable" }, { status: 502 });
  }
}
