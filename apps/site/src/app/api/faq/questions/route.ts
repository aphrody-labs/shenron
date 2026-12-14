import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { submitFaqQuestion } from "@/lib/faq";

export const dynamic = "force-dynamic";

const BUCKET_WINDOW_MS = 10 * 60 * 1000;
const BUCKET_MAX = 5;
const recentByKey = new Map<string, number[]>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const prev = (recentByKey.get(key) ?? []).filter((t) => now - t < BUCKET_WINDOW_MS);
  if (prev.length >= BUCKET_MAX) {
    recentByKey.set(key, prev);
    return true;
  }
  prev.push(now);
  recentByKey.set(key, prev);
  return false;
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  // Honeypot anti-bot silencieux
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json({ ok: true, id: "ignored" }, { status: 201 });
  }

  const viewer = await getSessionUser().catch(() => null);
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "anon";
  const rateKey = viewer?.user?.id ? `u:${viewer.user.id}` : `ip:${ip}`;
  if (isRateLimited(rateKey)) {
    return NextResponse.json(
      { error: "Trop de questions envoyées d'affilée. Réessayez dans quelques minutes." },
      { status: 429 },
    );
  }

  const result = await submitFaqQuestion(
    {
      title: String(body.title ?? ""),
      body: String(body.body ?? ""),
      category: typeof body.category === "string" ? body.category : undefined,
      authorName: typeof body.authorName === "string" ? body.authorName : undefined,
      isAnonymous: Boolean(body.isAnonymous),
    },
    {
      userId: viewer?.user?.id ?? null,
      username: viewer?.user?.username ?? null,
    },
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json({ ok: true, id: result.id }, { status: 201 });
}
