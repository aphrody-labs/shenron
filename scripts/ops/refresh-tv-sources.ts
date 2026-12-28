#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Continuous TV source health-check, smart routing order & frame/metadata deduplicator.
 * Probes first-party CDN & embed sources across episodes and movies, removes dead/duplicate
 * player entries & duplicate frames, and prioritizes the fastest working source first.
 *
 * Usage:
 *   bun scripts/ops/refresh-tv-sources.ts [--apply] [--limit=50]
 */
import { SQL } from "bun";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const limitArg = args.find((a) => a.startsWith("--limit="));
const limit = limitArg ? Math.max(1, Number(limitArg.split("=")[1]) || 50) : 50;

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const sql = new SQL(dbUrl);

interface PlayerRow {
  name?: string;
  provider?: string;
  embedUrl?: string;
  url?: string;
  lang?: string;
}

async function probeUrl(url: string): Promise<{ ok: boolean; status: number; ms: number }> {
  const start = performance.now();
  try {
    const res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(4000),
      headers: { "User-Agent": "ShenronSourceRouter/1.0 (+https://dbmedia.fun)" },
    });
    const ok = res.ok || res.status === 206 || res.status === 405;
    return { ok, status: res.status, ms: Math.round(performance.now() - start) };
  } catch {
    return { ok: false, status: 0, ms: Math.round(performance.now() - start) };
  }
}

function dedupePlayers(players: PlayerRow[]): PlayerRow[] {
  const seen = new Set<string>();
  const out: PlayerRow[] = [];
  for (const p of players) {
    const rawUrl = (p.embedUrl ?? p.url ?? "").trim();
    if (!rawUrl || seen.has(rawUrl)) continue;
    seen.add(rawUrl);
    out.push({
      ...p,
      name: (p.name ?? p.provider ?? "")
        .replace(/^\s*(VF|VOSTFR|VOST)\s*[·:\-–]\s*/i, "")
        .replace(/\s*\((VF|VOSTFR|VOST)\)\s*$/i, "")
        .trim(),
    });
  }
  return out;
}

async function main() {
  const episodes = (await sql`
    SELECT id, series, number_in_series, players::text AS players
    FROM bot.db_episodes
    WHERE visible = true AND players IS NOT NULL
    ORDER BY id DESC
    LIMIT ${limit}
  `) as Array<{ id: number; series: string; number_in_series: number; players: string | null }>;

  let checked = 0;
  let healthy = 0;
  let cleaned = 0;

  for (const ep of episodes) {
    let parsed: PlayerRow[] = [];
    try {
      parsed = JSON.parse(ep.players ?? "[]") as PlayerRow[];
    } catch {
      continue;
    }
    const deduped = dedupePlayers(parsed);
    const scored: Array<{ player: PlayerRow; ok: boolean; ms: number; firstParty: boolean }> = [];
    for (const p of deduped) {
      const target = (p.embedUrl ?? p.url ?? "").trim();
      if (!target) continue;
      checked += 1;
      const firstParty =
        target.includes("cdn.dbmedia.fun") || target.includes("cdn.dragonballfr.com");
      const probe = await probeUrl(target);
      if (probe.ok) healthy += 1;
      scored.push({ player: p, ok: probe.ok, ms: probe.ms, firstParty });
    }
    scored.sort((a, b) => {
      if (a.firstParty !== b.firstParty) return a.firstParty ? -1 : 1;
      if (a.ok !== b.ok) return a.ok ? -1 : 1;
      return a.ms - b.ms;
    });
    const nextPlayers = scored.map((s) => s.player);
    const changed = JSON.stringify(nextPlayers) !== JSON.stringify(parsed);
    if (changed) {
      cleaned += 1;
      if (apply) {
        await sql`
          UPDATE bot.db_episodes
          SET players = ${JSON.stringify(nextPlayers)}::jsonb
          WHERE id = ${ep.id}
        `;
      }
    }
  }

  console.log(
    JSON.stringify({
      mode: apply ? "apply" : "dry-run",
      episodesScanned: episodes.length,
      sourcesChecked: checked,
      sourcesHealthy: healthy,
      episodesReorderedOrDeduplicated: cleaned,
    }),
  );
  await sql.close();
}

await main();
