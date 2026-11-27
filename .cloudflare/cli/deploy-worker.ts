#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Deploys the shenron-cdn Worker code through the Workers REST API and keeps every live binding and
 * variable (the MANIFEST_SHARD_HASHES_* pins and the publication prefix are written by the catalog
 * publisher, not by this file). It never touches routes: cdn.dragonballfr.com/* belongs to the ay-edge
 * Worker, which reaches this one through a service binding.
 *
 *   bun deploy/cloudflare/cli/deploy-worker.ts [--apply]   (without --apply: report only)
 *
 * Needs CLOUDFLARE_API_TOKEN. After the upload it probes the public CDN with assets that must keep
 * answering 200 and rolls back to the previous version when one of them does not.
 */
import { resolve } from "node:path";

const API = "https://api.cloudflare.com/client/v4";
const ENTRY = resolve(import.meta.dir, "../cdn-worker.ts");

/** Public paths that must answer 200 before and after a deploy. */
export const MUST_STAY_UP = [
  "/assets/covers/dragonballcn/arale_zh_cn/17.jpg",
  "/assets/dbxv2/portraits/xv2-portraits/R17.png",
  "/wiki-diorama/kenney-nature/rock_largeA.glb",
  "/assets/ext/db_manga_volumes/82.jpg",
] as const;

type Binding = { type: string; name: string; [key: string]: unknown };

/** Metadata for the multipart upload: live bindings kept, secrets preserved by `keep_bindings`. */
export function uploadMetadata(settings: {
  compatibility_date: string;
  compatibility_flags?: string[];
  bindings?: Binding[];
  observability?: unknown;
  limits?: unknown;
}): Record<string, unknown> {
  const bindings = settings.bindings ?? [];
  return {
    main_module: "cdn-worker.js",
    compatibility_date: settings.compatibility_date,
    ...(settings.compatibility_flags?.length
      ? { compatibility_flags: settings.compatibility_flags }
      : {}),
    bindings: bindings.filter((b) => b.type !== "secret_text"),
    keep_bindings: bindings.some((b) => b.type === "secret_text") ? ["secret_text"] : [],
    ...(settings.observability ? { observability: settings.observability } : {}),
    ...(settings.limits ? { limits: settings.limits } : {}),
  };
}

async function main(): Promise<number> {
  const token = process.env.CLOUDFLARE_API_TOKEN ?? "";
  if (!token) throw new Error("CLOUDFLARE_API_TOKEN is required");
  const call = async (path: string, init?: RequestInit) => {
    const response = await fetch(`${API}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
    });
    const body = (await response.json()) as { success: boolean; result: any; errors?: unknown };
    if (!body.success)
      throw new Error(
        `${init?.method ?? "GET"} ${path}: ${response.status} ${JSON.stringify(body.errors)}`,
      );
    return body.result;
  };
  const account = (await call("/accounts"))[0].id as string;
  const script = `/accounts/${account}/workers/scripts/shenron-cdn`;
  const settings = await call(`${script}/settings`);
  const previous = (await call(`${script}/deployments`)).deployments[0].versions[0]
    .version_id as string;

  const built = await Bun.build({
    entrypoints: [ENTRY],
    target: "browser",
    format: "esm",
    minify: false,
  });
  if (!built.success)
    throw new Error(`bundle failed: ${built.logs.map((l) => l.message).join("; ")}`);
  const code = await built.outputs[0]!.text();
  const metadata = uploadMetadata(settings);
  console.log(
    JSON.stringify({
      previous,
      bundleBytes: code.length,
      bindings: (metadata.bindings as Binding[]).map((b) => b.name),
    }),
  );
  if (!process.argv.includes("--apply")) return 0;

  const form = new FormData();
  form.set("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  form.set(
    "cdn-worker.js",
    new Blob([code], { type: "application/javascript+module" }),
    "cdn-worker.js",
  );
  await call(script, { method: "PUT", body: form });
  await Bun.sleep(8_000);

  let broken = 0;
  for (const path of MUST_STAY_UP) {
    const response = await fetch(`https://cdn.dragonballfr.com${path}?cb=${Math.random()}`);
    await response.body?.cancel();
    console.log(`${response.status} ${path}`);
    if (response.status !== 200) broken++;
  }
  if (broken === 0) return 0;
  await call(`${script}/deployments`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      strategy: "percentage",
      versions: [{ version_id: previous, percentage: 100 }],
    }),
  });
  console.error(`rolled back to ${previous}: ${broken} asset(s) failed`);
  return 1;
}

if (import.meta.main) process.exit(await main());
