// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { getAllInterviewRecords } from "@/lib/interviews-catalog";

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function buildSnippet(text: string, tokens: string[]): { snippet: string | null; hits: number } {
  if (!text) return { snippet: null, hits: 0 };
  const normText = norm(text);
  let hits = 0;
  let firstIdx = -1;
  for (const t of tokens) {
    let pos = 0;
    while (pos < normText.length) {
      const idx = normText.indexOf(t, pos);
      if (idx === -1) break;
      hits++;
      if (firstIdx === -1 || idx < firstIdx) firstIdx = idx;
      pos = idx + t.length;
    }
  }
  if (hits === 0 || firstIdx === -1) return { snippet: null, hits: 0 };

  // Extract readable window around firstIdx from the original text
  const start = Math.max(0, firstIdx - 65);
  const end = Math.min(text.length, firstIdx + 125);
  const raw = text.slice(start, end).replace(/\s+/g, " ").trim();
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  return { snippet: `${prefix}${raw}${suffix}`, hits };
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return NextResponse.json({ query: q, total: 0, matches: [] });
  }

  const tokens = Array.from(
    new Set(
      norm(q)
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2),
    ),
  );
  if (tokens.length === 0) {
    return NextResponse.json({ query: q, total: 0, matches: [] });
  }

  const all = getAllInterviewRecords();
  const matches: Array<{
    slug: string;
    score: number;
    hitCount: number;
    snippet: string | null;
  }> = [];

  for (const item of all) {
    const rec = item as typeof item & {
      textFr?: string | null;
      textEn?: string | null;
      textJa?: string | null;
    };
    const participantNames = item.participants.map((p) => p.name).join(" ");
    const meta = norm(
      [
        item.titleFr,
        item.titleJa ?? "",
        item.titleEn,
        item.publication,
        participantNames,
        item.topics.join(" "),
        item.summaryFr,
      ].join(" "),
    );
    const fr = norm(rec.textFr ?? "");
    const en = norm(rec.textEn ?? "");
    const ja = (rec.textJa ?? "").toLowerCase();

    const fullHay = `${meta} ${fr} ${en} ${ja}`;
    if (!tokens.every((t) => fullHay.includes(t))) continue;

    let score = 0;
    for (const t of tokens) {
      if (norm(item.titleFr).includes(t) || norm(item.titleEn).includes(t)) score += 12;
      if (norm(participantNames).includes(t)) score += 9;
      if (norm(item.publication).includes(t)) score += 6;
      if (fr.includes(t)) score += 4;
      if (en.includes(t)) score += 3;
      if (ja.includes(t)) score += 3;
    }

    const frHit = buildSnippet(rec.textFr ?? "", tokens);
    const enHit = frHit.hits > 0 ? frHit : buildSnippet(rec.textEn ?? "", tokens);
    const jaHit = enHit.hits > 0 ? enHit : buildSnippet(rec.textJa ?? "", tokens);
    const totalHits =
      frHit.hits +
      (frHit.hits === 0 ? enHit.hits : 0) +
      (frHit.hits === 0 && enHit.hits === 0 ? jaHit.hits : 0);

    matches.push({
      slug: item.slug,
      score: score + Math.min(totalHits, 10),
      hitCount: totalHits,
      snippet: jaHit.snippet,
    });
  }

  matches.sort((a, b) => b.score - a.score);

  return NextResponse.json({
    query: q,
    total: matches.length,
    matches: matches.slice(0, 250),
  });
}
