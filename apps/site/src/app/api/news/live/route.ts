// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";
import { fetchLiveExternalNews } from "@/lib/live-news";

export async function GET() {
  const items = await fetchLiveExternalNews();
  return NextResponse.json(
    {
      items,
      fetchedAt: new Date().toISOString(),
      sources: [...new Set(items.map((item) => item.sourceLabel))],
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
      },
    },
  );
}
