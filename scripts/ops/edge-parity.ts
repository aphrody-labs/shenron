#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Compares nginx with the shadow shenron-edge (ADR 0012, step 1): same host and path, status,
 * content type and redirect target must match; bodies are compared by hash for the static paths.
 *
 *   ssh -L 28443:127.0.0.1:443 -L 28444:127.0.0.1:18543 prd -N &
 *   bun scripts/ops/edge-parity.ts [--nginx 127.0.0.1:28443] [--edge 127.0.0.1:28444]
 */
import { parseArgs } from "node:util";

export interface Probe {
  host: string;
  path: string;
  /** Compare the body hash too (static content, no per-request nonce). */
  body?: boolean;
}

export const PROBES: readonly Probe[] = [
  { host: "dragonballfr.com", path: "/" },
  { host: "dragonballfr.com", path: "/wiki" },
  { host: "dragonballfr.com", path: "/robots.txt", body: true },
  { host: "dragonballfr.com", path: "/sitemap.xml" },
  { host: "dragonballfr.com", path: "/api/health" },
  { host: "dragonballfr.com", path: "/mcp" },
  { host: "www.dragonballfr.com", path: "/" },
  { host: "wiki.dragonballfr.com", path: "/" },
  { host: "wiki.dragonballfr.com", path: "/robots.txt", body: true },
  { host: "api.dragonballfr.com", path: "/api/v1/health" },
  { host: "api.dragonballfr.com", path: "/api/openapi.json", body: true },
  { host: "tv.dragonballfr.com", path: "/" },
  {
    host: "tv.dragonballfr.com",
    path: "/watch/dragon-ball-super-beerus-001-le-dieu-de-la-destruction",
  },
  { host: "tv.dragonballfr.com", path: "/robots.txt", body: true },
  { host: "games.dragonballfr.com", path: "/" },
  { host: "games.dragonballfr.com", path: "/api/v1/games/cdn/manifest" },
  { host: "dev.dragonballfr.com", path: "/" },
  { host: "bot.dragonballfr.com", path: "/" },
];

export interface Observation {
  status: number;
  type: string;
  location: string;
  hash: string;
}

export function differences(a: Observation, b: Observation, compareBody: boolean): string[] {
  const out: string[] = [];
  if (a.status !== b.status) out.push(`status ${a.status} vs ${b.status}`);
  if (a.type !== b.type) out.push(`type ${a.type} vs ${b.type}`);
  if (a.location !== b.location) out.push(`location ${a.location} vs ${b.location}`);
  if (compareBody && a.hash !== b.hash) out.push("body differs");
  return out;
}

async function observe(target: string, probe: Probe): Promise<Observation> {
  const response = await fetch(`https://${target}${probe.path}`, {
    redirect: "manual",
    headers: { host: probe.host, "accept-encoding": "identity" },
    tls: { serverName: probe.host, rejectUnauthorized: false },
    signal: AbortSignal.timeout(20_000),
  });
  const body = new Uint8Array(await response.arrayBuffer());
  return {
    status: response.status,
    type: (response.headers.get("content-type") ?? "").split(";")[0]!.trim(),
    location: response.headers.get("location") ?? "",
    hash: Bun.hash(body).toString(16),
  };
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      nginx: { type: "string", default: "127.0.0.1:28443" },
      edge: { type: "string", default: "127.0.0.1:28444" },
    },
  });
  let failures = 0;
  for (const probe of PROBES) {
    try {
      const [a, b] = [await observe(values.nginx!, probe), await observe(values.edge!, probe)];
      const diff = differences(a, b, probe.body === true);
      if (diff.length) failures++;
      console.log(
        `${diff.length ? "DIFF" : "same"}  ${a.status}/${b.status}  ${probe.host}${probe.path}${diff.length ? "  " + diff.join("; ") : ""}`,
      );
    } catch (error) {
      failures++;
      console.log(
        `FAIL  ${probe.host}${probe.path}  ${error instanceof Error ? error.message : error}`,
      );
    }
  }
  console.log(`${PROBES.length - failures}/${PROBES.length} identical`);
  process.exit(failures === 0 ? 0 : 1);
}
