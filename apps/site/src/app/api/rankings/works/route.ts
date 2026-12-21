// SPDX-License-Identifier: Apache-2.0
/**
 * GET /api/rankings/works?board=<boardId>
 * Returns the complete, unclipped rating list for a `/rankings` works board
 * (DBFR community ratings first, supplemented only for unrated works by verified IMDb reference ratings).
 */
import { boardById, type CommunityTopBoardId } from "@/lib/community-tops";
import { getCommunityBoardFull } from "@/lib/community-tops-data";

export const runtime = "nodejs";

export async function GET(req: Request): Promise<Response> {
  const rawBoard = new URL(req.url).searchParams.get("board")?.trim() || "global";
  const def = boardById(rawBoard);
  if (!def) {
    return Response.json({ ok: false, error: "invalid_board" }, { status: 400 });
  }

  try {
    const payload = await getCommunityBoardFull(def.id as CommunityTopBoardId);
    return Response.json(
      { ok: true, ...payload },
      {
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
        },
      },
    );
  } catch (err) {
    console.error("[rankings/works] GET failed", err);
    return Response.json({ ok: false, error: "fetch_failed" }, { status: 500 });
  }
}
