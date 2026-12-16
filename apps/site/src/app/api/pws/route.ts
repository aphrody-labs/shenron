// SPDX-License-Identifier: Apache-2.0
import { NextResponse, type NextRequest } from "next/server";
import { resolvePowerConsensusPayload } from "@/lib/power-consensus";
import { DEFAULT_POWER_SCALING_LINKS, getTierMeta } from "@/lib/power-consensus-shared";

export const dynamic = "force-dynamic";

function norm(v: string): string {
  return v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Public read-only PWS API used by the Discord bot (/pws, /vs) and external tools.
 * Supports:
 *   GET /api/pws?q=kid+buu       -> search entries
 *   GET /api/pws?slug=son-goku   -> all entries for a character wikiSlug
 *   GET /api/pws?vs=kid+buu,buuhan -> 1v1 matchup resolution with direct scaling proofs
 *   GET /api/pws?limit=25        -> top N ranked entries
 */
export async function GET(req: NextRequest) {
  try {
    const payload = await resolvePowerConsensusPayload();
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() ?? "";
    const slug = searchParams.get("slug")?.trim() ?? "";
    const vs = searchParams.get("vs")?.trim() ?? "";
    const limit = Math.max(1, Math.min(100, Number(searchParams.get("limit") ?? 25) || 25));

    const sagaMap = new Map(payload.sagas.map((s) => [s.id, s]));
    const activeEntries = payload.entries.filter((e) => !e.hidden && e.rank > 0);
    const links = payload.savedConfig?.scalingLinks ?? [...DEFAULT_POWER_SCALING_LINKS];

    const serialize = (e: (typeof activeEntries)[number]) => {
      const saga = sagaMap.get(e.sagaId);
      const tier = e.tierId ? getTierMeta(e.tierId) : null;
      return {
        id: e.id,
        rank: e.rank,
        tiedWithPrev: Boolean(e.tiedWithPrev),
        tieGroupLabel: e.tieGroupLabel ?? null,
        name: e.name,
        formLabel: e.formLabel,
        sagaId: e.sagaId,
        sagaLabel: saga?.shortLabel ?? e.sagaId,
        tierId: e.tierId ?? null,
        tierLabel: tier?.label ?? null,
        wikiSlug: e.wikiSlug,
        imageUrl: e.imageUrl,
        officialPowerNote: e.officialPowerNote ?? null,
        justification: e.justification,
        source: e.source,
        feats: e.feats ?? [],
      };
    };

    if (vs) {
      const parts = vs
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
      const findBest = (term: string) => {
        const n = norm(term);
        return (
          activeEntries.find((e) => e.id === term) ??
          activeEntries.find((e) => norm(e.name) === n) ??
          activeEntries.find((e) => norm(`${e.name} ${e.formLabel}`).includes(n)) ??
          activeEntries.find((e) => norm(e.wikiSlug).includes(n)) ??
          null
        );
      };
      const left = parts[0] ? findBest(parts[0]) : null;
      const right = parts[1] ? findBest(parts[1]) : null;
      const directLinks =
        left && right
          ? links.filter(
              (l) =>
                (l.fromId === left.id && l.toId === right.id) ||
                (l.fromId === right.id && l.toId === left.id),
            )
          : [];
      return NextResponse.json(
        {
          ok: true,
          left: left ? serialize(left) : null,
          right: right ? serialize(right) : null,
          directLinks,
          totalRanked: activeEntries.length,
        },
        { status: 200, headers: { "cache-control": "public, max-age=30" } },
      );
    }

    if (slug) {
      const nSlug = norm(slug);
      const matches = activeEntries.filter((e) => norm(e.wikiSlug) === nSlug);
      return NextResponse.json(
        {
          ok: true,
          entries: matches.map(serialize),
          totalRanked: activeEntries.length,
        },
        { status: 200, headers: { "cache-control": "public, max-age=30" } },
      );
    }

    if (q) {
      const nq = norm(q);
      const matches = activeEntries
        .filter((e) => norm(`${e.name} ${e.formLabel} ${e.wikiSlug}`).includes(nq))
        .slice(0, limit);
      return NextResponse.json(
        {
          ok: true,
          entries: matches.map(serialize),
          totalRanked: activeEntries.length,
        },
        { status: 200, headers: { "cache-control": "public, max-age=30" } },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        entries: activeEntries.slice(0, limit).map(serialize),
        totalRanked: activeEntries.length,
      },
      { status: 200, headers: { "cache-control": "public, max-age=30" } },
    );
  } catch (err) {
    console.error("[api/pws] failed:", err);
    return NextResponse.json(
      { ok: false, error: "Impossible de charger le classement PWS." },
      { status: 500 },
    );
  }
}
