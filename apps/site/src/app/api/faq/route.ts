import { NextResponse } from "next/server";
import { listPublicFaqPosts, type FaqSort } from "@/lib/faq";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? "";
  const tag = url.searchParams.get("tag") ?? "";
  const rawSort = url.searchParams.get("sort");
  const sort: FaqSort = rawSort === "popular" || rawSort === "discussed" ? rawSort : "recent";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
  const limit = 24;
  const offset = (page - 1) * limit;

  const data = await listPublicFaqPosts({ q, tag, sort, limit, offset });
  return NextResponse.json(data, { status: 200 });
}
