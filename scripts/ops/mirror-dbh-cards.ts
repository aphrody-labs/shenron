#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Idempotent Dragon Ball Heroes artwork mirror via authorized `/api/admin/cards`.
 *
 * Reads `SHENRON_ADMIN_TOKEN` (or `DATABOOKS_API_TOKEN`) from process.env or
 * repo-relative dotenv files in memory, never printing or persisting secrets.
 *
 * Usage:
 *   bun scripts/ops/mirror-dbh-cards.ts [--series-id <id>] [--batch-size 5]
 *                                       [--concurrency 2] [--retries 4]
 *                                       [--dry-run] [--audit] [--self-test]
 */

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const DEFAULT_DBH_SERIES_ID = "qqcktqlcoxsozhaoqob39p5z";
export const DBH_RIGHTS =
  "Official Bandai Carddass Dragon Ball Heroes reference artwork (carddass.com/dbh)";

const REPO_ROOT = join(import.meta.dir, "..", "..");
const MAX_API_BATCH = 20;

export interface AdminCardItem {
  id: string;
  cardNumber: string;
  name: string;
  setName: string;
  seriesName?: string;
}

export interface MirrorCandidate {
  card: AdminCardItem;
  sourceImageUrl: string;
  attempt: number;
}

export function buildDbhImageCandidates(cardNumber: string): string[] {
  const raw = cardNumber.trim();
  const base = "https://www.carddass.com/dbh/image/cardlist/dummys";
  const variants = new Set<string>([
    `${base}/${encodeURIComponent(raw)}.jpg`,
    `${base}/${encodeURIComponent(raw)}.png`,
    `${base}/${encodeURIComponent(raw.replace(/\s+/g, "_"))}.jpg`,
    `${base}/${encodeURIComponent(raw.replace(/\s+/g, ""))}.jpg`,
  ]);
  return [...variants];
}

export function isTransientError(error: string): boolean {
  if (error === "fetch_failed" || error === "network_error") return true;
  if (error === "http_429" || error === "api_429") return true;
  return /^(?:http|api)_5\d\d$/.test(error);
}

export function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const safeSize = Math.max(1, Math.min(MAX_API_BATCH, Math.trunc(size)));
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    out.push(items.slice(i, i + safeSize));
  }
  return out;
}

export function computeBackoffMs(round: number, baseDelayMs = 1_200): number {
  const exp = Math.min(20_000, baseDelayMs * 2 ** Math.max(0, round));
  const jitter = Math.floor(Math.random() * 400);
  return exp + jitter;
}

function lastEnvAssignment(content: string, names: readonly string[]): string | undefined {
  for (const name of names) {
    const prefix = `${name}=`;
    const line = content.split(/\r?\n/).findLast((l) => l.trimStart().startsWith(prefix));
    if (!line) continue;
    const raw = line
      .trimStart()
      .slice(prefix.length)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (raw.length >= 16) return raw;
  }
  return undefined;
}

export function resolveAdminToken(env: Record<string, string | undefined> = process.env): string {
  const names = ["SHENRON_ADMIN_TOKEN", "DATABOOKS_API_TOKEN"] as const;
  for (const name of names) {
    const direct = env[name]?.trim();
    if (direct && direct.length >= 16) return direct;
  }
  const candidateFiles = [
    join(REPO_ROOT, "apps", "site", ".env.local"),
    join(REPO_ROOT, "apps", "site", ".env"),
    join(REPO_ROOT, ".env.local"),
    join(REPO_ROOT, ".env"),
  ];
  for (const path of candidateFiles) {
    if (!existsSync(path)) continue;
    const val = lastEnvAssignment(readFileSync(path, "utf8"), names);
    if (val) return val;
  }
  throw new Error(
    "Missing SHENRON_ADMIN_TOKEN (or DATABOOKS_API_TOKEN) in environment or repo dotenv files.",
  );
}

function parseCli(argv: readonly string[]) {
  const opt = (name: string, fallback?: string): string | undefined => {
    const idx = argv.indexOf(`--${name}`);
    return idx >= 0 && argv[idx + 1] && !argv[idx + 1]!.startsWith("--") ? argv[idx + 1] : fallback;
  };
  return {
    baseUrl: (
      opt("base-url") ??
      process.env.SHENRON_PUBLIC_SITE_URL ??
      process.env.DATABOOKS_API_BASE ??
      "https://dragonballfr.com"
    ).replace(/\/+$/, ""),
    seriesId: opt("series-id", DEFAULT_DBH_SERIES_ID)!,
    batchSize: Math.max(1, Math.min(MAX_API_BATCH, Number(opt("batch-size", "5")) || 5)),
    concurrency: Math.max(1, Math.min(6, Number(opt("concurrency", "2")) || 2)),
    retries: Math.max(0, Math.min(8, Number(opt("retries", "4")) || 4)),
    delayMs: Math.max(0, Number(opt("delay-ms", "200")) || 200),
    dryRun: argv.includes("--dry-run"),
    audit: argv.includes("--audit"),
    selfTest: argv.includes("--self-test"),
  };
}

function runSelfTest(): void {
  const urls = buildDbhImageCandidates("HG5-SEC CP");
  assert.equal(urls[0], "https://www.carddass.com/dbh/image/cardlist/dummys/HG5-SEC%20CP.jpg");
  assert.ok(urls.some((u) => u.endsWith("HG5-SEC%20CP.png")));
  assert.equal(isTransientError("fetch_failed"), true);
  assert.equal(isTransientError("http_503"), true);
  assert.equal(isTransientError("api_429"), true);
  assert.equal(isTransientError("http_404"), false);
  assert.equal(isTransientError("invalid_magic"), false);
  assert.equal(chunkArray([1, 2, 3, 4, 5], 2).length, 3);
  assert.equal(chunkArray([1, 2, 3], 99).length, 1);
  assert.ok(computeBackoffMs(1, 1000) >= 2000);
  const tok = resolveAdminToken({ SHENRON_ADMIN_TOKEN: "test-token-value-123456" });
  assert.equal(tok, "test-token-value-123456");
  console.log("mirror-dbh-cards self-test OK");
}

async function fetchAdminJson<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(45_000),
    headers: {
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} on ${url}: ${body.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

async function fetchAllMissing(
  baseUrl: string,
  seriesId: string,
  token: string,
): Promise<{
  series: Array<{ id: string; name: string; slug: string }>;
  total: number;
  cards: AdminCardItem[];
}> {
  const cards: AdminCardItem[] = [];
  let offset = 0;
  let total = 0;
  let series: Array<{ id: string; name: string; slug: string }> = [];
  for (;;) {
    const page = await fetchAdminJson<{
      series: Array<{ id: string; name: string; slug: string }>;
      total: number;
      cards: AdminCardItem[];
    }>(
      `${baseUrl}/api/admin/cards?seriesId=${encodeURIComponent(seriesId)}&missingImage=1&limit=500&offset=${offset}`,
      token,
    );
    if (offset === 0) {
      total = page.total;
      series = page.series;
    }
    if (!page.cards.length) break;
    cards.push(...page.cards);
    offset += page.cards.length;
    if (cards.length >= total) break;
  }
  return { series, total, cards };
}

async function runAudit(baseUrl: string, token: string): Promise<void> {
  const root = await fetchAdminJson<{
    series: Array<{ id: string; name: string; slug: string; status: string }>;
    sets: Array<{ id: string; seriesId: string; name: string }>;
  }>(`${baseUrl}/api/admin/cards?limit=1`, token);
  for (const s of root.series) {
    const [all, missing] = await Promise.all([
      fetchAdminJson<{ total: number }>(
        `${baseUrl}/api/admin/cards?seriesId=${encodeURIComponent(s.id)}&limit=1`,
        token,
      ),
      fetchAdminJson<{ total: number }>(
        `${baseUrl}/api/admin/cards?seriesId=${encodeURIComponent(s.id)}&missingImage=1&limit=1`,
        token,
      ),
    ]);
    const setsCount = root.sets.filter((st) => st.seriesId === s.id).length;
    const withImg = Math.max(0, all.total - missing.total);
    const pct = all.total > 0 ? ((withImg / all.total) * 100).toFixed(1) : "0.0";
    console.log(
      `${s.name} (${s.id}) | sets=${setsCount} | cards=${all.total} | illustrated=${withImg} (${pct}%) | missing=${missing.total}`,
    );
  }
}

async function main(): Promise<void> {
  const cfg = parseCli(Bun.argv.slice(2));
  if (cfg.selfTest) {
    runSelfTest();
    return;
  }
  const token = resolveAdminToken();
  if (cfg.audit) {
    await runAudit(cfg.baseUrl, token);
    return;
  }

  const endpoint = `${cfg.baseUrl}/api/admin/cards`;
  const initial = await fetchAllMissing(cfg.baseUrl, cfg.seriesId, token);
  const seriesInfo = initial.series.find((s) => s.id === cfg.seriesId);
  console.log(
    `[mirror-dbh-cards] series=${seriesInfo?.name ?? cfg.seriesId} missing=${initial.cards.length} (total reported=${initial.total})`,
  );
  if (initial.cards.length === 0) return;

  if (cfg.dryRun) {
    for (const sample of initial.cards.slice(0, 10)) {
      console.log(
        `  [dry-run] ${sample.cardNumber} (${sample.setName}) -> ${buildDbhImageCandidates(sample.cardNumber)[0]}`,
      );
    }
    return;
  }

  let queue: MirrorCandidate[] = initial.cards.map((card) => ({
    card,
    sourceImageUrl: buildDbhImageCandidates(card.cardNumber)[0]!,
    attempt: 0,
  }));

  let totalUpdated = 0;
  const permanentFailures = new Map<string, { cardNumber: string; error: string; url: string }>();

  for (let round = 0; round <= cfg.retries && queue.length > 0; round++) {
    // Reduce batch size and concurrency on retry rounds to isolate transient/rate-limit errors.
    const batchSize = round === 0 ? cfg.batchSize : 1;
    const concurrency = round === 0 ? cfg.concurrency : Math.min(2, cfg.concurrency);
    const batches = chunkArray(queue, batchSize);
    const nextQueue: MirrorCandidate[] = [];
    const roundErrors = new Map<string, number>();
    let completedBatches = 0;
    let cursor = 0;

    if (round > 0) {
      const waitMs = computeBackoffMs(round - 1);
      console.log(
        `[mirror-dbh-cards] retry round ${round}/${cfg.retries}: ${queue.length} cards, sleeping ${waitMs}ms...`,
      );
      await Bun.sleep(waitMs);
    }

    await Promise.all(
      Array.from({ length: concurrency }, async () => {
        while (cursor < batches.length) {
          const batch = batches[cursor++]!;
          const byId = new Map(batch.map((c) => [c.card.id, c]));
          try {
            const res = await fetch(endpoint, {
              method: "POST",
              signal: AbortSignal.timeout(45_000),
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                action: "mirrorArtwork",
                items: batch.map((c) => ({
                  cardId: c.card.id,
                  sourceImageUrl: c.sourceImageUrl,
                  rights: DBH_RIGHTS,
                })),
              }),
            });

            if (!res.ok) {
              const code = `api_${res.status}`;
              roundErrors.set(code, (roundErrors.get(code) ?? 0) + batch.length);
              if (isTransientError(code) && round < cfg.retries) {
                nextQueue.push(...batch.map((c) => ({ ...c, attempt: c.attempt + 1 })));
              } else {
                for (const c of batch) {
                  permanentFailures.set(c.card.id, {
                    cardNumber: c.card.cardNumber,
                    error: code,
                    url: c.sourceImageUrl,
                  });
                }
              }
            } else {
              const data = (await res.json()) as {
                updated: number;
                failed: Array<{ cardId: string; error: string }>;
              };
              totalUpdated += data.updated;
              for (const fail of data.failed) {
                roundErrors.set(fail.error, (roundErrors.get(fail.error) ?? 0) + 1);
                const candidate = byId.get(fail.cardId);
                if (!candidate) continue;
                if (isTransientError(fail.error) && round < cfg.retries) {
                  nextQueue.push({ ...candidate, attempt: candidate.attempt + 1 });
                } else if (fail.error === "http_404") {
                  const alts = buildDbhImageCandidates(candidate.card.cardNumber);
                  const nextIdx = alts.indexOf(candidate.sourceImageUrl) + 1;
                  if (nextIdx > 0 && nextIdx < alts.length && round < cfg.retries) {
                    nextQueue.push({
                      card: candidate.card,
                      sourceImageUrl: alts[nextIdx]!,
                      attempt: candidate.attempt + 1,
                    });
                  } else {
                    permanentFailures.set(candidate.card.id, {
                      cardNumber: candidate.card.cardNumber,
                      error: fail.error,
                      url: candidate.sourceImageUrl,
                    });
                  }
                } else {
                  permanentFailures.set(candidate.card.id, {
                    cardNumber: candidate.card.cardNumber,
                    error: fail.error,
                    url: candidate.sourceImageUrl,
                  });
                }
              }
            }
          } catch {
            roundErrors.set(
              "network_error",
              (roundErrors.get("network_error") ?? 0) + batch.length,
            );
            if (round < cfg.retries) {
              nextQueue.push(...batch.map((c) => ({ ...c, attempt: c.attempt + 1 })));
            } else {
              for (const c of batch) {
                permanentFailures.set(c.card.id, {
                  cardNumber: c.card.cardNumber,
                  error: "network_error",
                  url: c.sourceImageUrl,
                });
              }
            }
          }

          completedBatches++;
          if (completedBatches % 20 === 0 || completedBatches === batches.length) {
            console.log(
              `[round ${round}] batches=${completedBatches}/${batches.length} totalUpdated=${totalUpdated} pendingRetry=${nextQueue.length} errors=${JSON.stringify(Object.fromEntries(roundErrors))}`,
            );
          }
          if (cfg.delayMs > 0) await Bun.sleep(cfg.delayMs);
        }
      }),
    );

    queue = nextQueue;
  }

  for (const leftover of queue) {
    if (!permanentFailures.has(leftover.card.id)) {
      permanentFailures.set(leftover.card.id, {
        cardNumber: leftover.card.cardNumber,
        error: "max_retries_exceeded",
        url: leftover.sourceImageUrl,
      });
    }
  }

  const remaining = await fetchAdminJson<{ total: number }>(
    `${cfg.baseUrl}/api/admin/cards?seriesId=${encodeURIComponent(cfg.seriesId)}&missingImage=1&limit=1`,
    token,
  );
  console.log(
    `[mirror-dbh-cards] DONE updated=${totalUpdated} remainingMissing=${remaining.total} permanentFailures=${permanentFailures.size}`,
  );
  if (permanentFailures.size > 0) {
    console.log(
      "Sample permanent failures:",
      JSON.stringify([...permanentFailures.values()].slice(0, 20), null, 2),
    );
  }
}

if (import.meta.main) {
  main().catch((err) => {
    console.error("[mirror-dbh-cards] fatal:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
