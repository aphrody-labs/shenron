// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const VOTES_IDENTITY = "site:pws-community-votes-v1";

interface StoredPwsVotes {
  /** entryId -> { userId -> "agree" | "debate" } */
  byEntry: Record<string, Record<string, "agree" | "debate">>;
}

function toRows<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (
    res &&
    typeof res === "object" &&
    "rows" in res &&
    Array.isArray((res as { rows?: unknown }).rows)
  ) {
    return (res as { rows: T[] }).rows;
  }
  return [];
}

async function readVotes(): Promise<StoredPwsVotes> {
  try {
    const res = await db.execute(sql`
      SELECT prefs
      FROM public.user_preferences
      WHERE identity = ${VOTES_IDENTITY}
      LIMIT 1
    `);
    const rows = toRows<{ prefs?: unknown }>(res);
    const prefs = rows[0]?.prefs as StoredPwsVotes | undefined;
    if (prefs && typeof prefs === "object" && prefs.byEntry && typeof prefs.byEntry === "object") {
      return prefs;
    }
    return { byEntry: {} };
  } catch {
    return { byEntry: {} };
  }
}

async function writeVotes(store: StoredPwsVotes): Promise<void> {
  const json = JSON.stringify(store);
  await db.execute(sql`
    INSERT INTO public.user_preferences (id, identity, "userId", prefs, "eventCount", "updatedAt")
    VALUES (${VOTES_IDENTITY}, ${VOTES_IDENTITY}, NULL, ${json}::jsonb, 1, NOW())
    ON CONFLICT (identity)
    DO UPDATE SET
      prefs = EXCLUDED.prefs,
      "eventCount" = COALESCE(public.user_preferences."eventCount", 0) + 1,
      "updatedAt" = NOW()
  `);
}

function summarizeVotes(store: StoredPwsVotes, userId: string | null) {
  const counts: Record<string, { agree: number; debate: number; mine?: "agree" | "debate" }> = {};
  for (const [entryId, userVotes] of Object.entries(store.byEntry)) {
    let agree = 0;
    let debate = 0;
    for (const v of Object.values(userVotes)) {
      if (v === "agree") agree += 1;
      else if (v === "debate") debate += 1;
    }
    if (agree > 0 || debate > 0) {
      counts[entryId] = {
        agree,
        debate,
        ...(userId && userVotes[userId] ? { mine: userVotes[userId] } : {}),
      };
    }
  }
  return counts;
}

export async function GET() {
  const [store, session] = await Promise.all([readVotes(), getSessionUser().catch(() => null)]);
  const userId = session?.user?.id ? String(session.user.id) : null;
  return NextResponse.json(
    { ok: true, authenticated: Boolean(userId), votes: summarizeVotes(store, userId) },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}

export async function POST(req: NextRequest) {
  const session = await getSessionUser().catch(() => null);
  const userId = session?.user?.id ? String(session.user.id) : null;
  if (!userId) {
    return NextResponse.json(
      { ok: false, error: "Connecte-toi à ton compte Dragon Ball FR pour voter." },
      { status: 401 },
    );
  }

  const body = (await req.json().catch(() => null)) as {
    entryId?: string;
    vote?: "agree" | "debate";
  } | null;

  if (
    !body?.entryId ||
    typeof body.entryId !== "string" ||
    (body.vote !== "agree" && body.vote !== "debate")
  ) {
    return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  }

  const entryId = body.entryId.trim().slice(0, 100);
  const store = await readVotes();
  const entryVotes = { ...store.byEntry[entryId] };
  if (entryVotes[userId] === body.vote) {
    delete entryVotes[userId];
  } else {
    entryVotes[userId] = body.vote;
  }
  store.byEntry[entryId] = entryVotes;
  await writeVotes(store);

  return NextResponse.json(
    { ok: true, votes: summarizeVotes(store, userId) },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}
