// SPDX-License-Identifier: Apache-2.0
/**
 * Contract of the pull deploy shared by `publish-server.ts` (PC or CI) and `pull-server.ts` (n3).
 *
 * R2 layout (bucket `shenron-cdn`, private: the CDN Worker never serves `server/`):
 *   server/<sha>/<lane>/<path>   immutable lane files, uploaded first
 *   server/latest.json           this manifest, written last (the switch the puller watches)
 *
 * A lane that a publish does not rebuild keeps its entry and files from the previous manifest, so
 * the Rust and bot lanes ship independently while n3 reads one manifest.
 */

export const LANES = ["rust", "bot"] as const;
export type Lane = (typeof LANES)[number];

export const SERVER_PREFIX = "server/";
export const LATEST_KEY = `${SERVER_PREFIX}latest.json`;
export const DEPLOY_LOCK = "/run/lock/shenron-deploy.lock";
export const RELEASE_ROOT = "/opt/shenron";

export interface ServerFile {
  lane: Lane;
  /** Path inside the lane directory (`shenron`, `native/libshenron_ffi.so`, `infra/systemd/x`). */
  path: string;
  /** R2 object key (`server/<sha>/<lane>/<path>`), possibly from an earlier publish. */
  key: string;
  sha256: string;
  size: number;
  /** POSIX permission bits (0o755 or 0o644). */
  mode: number;
}

export interface ServerManifest {
  schema: 1;
  /** Git commit of the latest publish. */
  sha: string;
  publishedAt: string;
  /** Git commit each lane was built from (the lane directory name on n3). */
  lanes: Partial<Record<Lane, { sha: string }>>;
  files: ServerFile[];
}

const SHA = /^[0-9a-f]{40}$/;
const SHA256 = /^[0-9a-f]{64}$/;

export function objectKey(sha: string, lane: Lane, path: string): string {
  return `${SERVER_PREFIX}${sha}/${lane}/${path}`;
}

/** A lane-relative path: no absolute part, no `..`, no empty or dot segment. */
export function safeLanePath(path: string): boolean {
  if (!path || path.length > 512 || path.startsWith("/") || path.includes("\\")) return false;
  return path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}

/** Validates an untrusted manifest; throws on the first violation, never returns a partial one. */
export function parseManifest(value: unknown): ServerManifest {
  if (typeof value !== "object" || value === null) throw new Error("manifest is not an object");
  const m = value as Record<string, unknown>;
  if (m.schema !== 1) throw new Error("manifest schema must be 1");
  if (typeof m.sha !== "string" || !SHA.test(m.sha)) throw new Error("manifest sha invalid");
  if (typeof m.publishedAt !== "string" || Number.isNaN(Date.parse(m.publishedAt)))
    throw new Error("manifest publishedAt invalid");
  if (typeof m.lanes !== "object" || m.lanes === null) throw new Error("manifest lanes invalid");
  const lanes: ServerManifest["lanes"] = {};
  for (const [name, entry] of Object.entries(m.lanes as Record<string, unknown>)) {
    if (!LANES.includes(name as Lane)) throw new Error(`unknown lane ${name}`);
    const sha = (entry as { sha?: unknown } | null)?.sha;
    if (typeof sha !== "string" || !SHA.test(sha)) throw new Error(`lane ${name} sha invalid`);
    lanes[name as Lane] = { sha };
  }
  if (!Array.isArray(m.files)) throw new Error("manifest files invalid");
  const seen = new Set<string>();
  const files: ServerFile[] = [];
  for (const raw of m.files as Record<string, unknown>[]) {
    const { lane, path, key, sha256, size, mode } = raw ?? {};
    if (!LANES.includes(lane as Lane) || !lanes[lane as Lane])
      throw new Error(`file lane ${String(lane)} not declared`);
    if (typeof path !== "string" || !safeLanePath(path)) throw new Error(`unsafe path ${path}`);
    if (typeof key !== "string" || !key.startsWith(SERVER_PREFIX) || !key.endsWith(`/${path}`))
      throw new Error(`key of ${path} outside ${SERVER_PREFIX}`);
    if (typeof sha256 !== "string" || !SHA256.test(sha256)) throw new Error(`sha256 of ${path}`);
    if (typeof size !== "number" || !Number.isSafeInteger(size) || size < 0)
      throw new Error(`size of ${path}`);
    if (mode !== 0o755 && mode !== 0o644) throw new Error(`mode of ${path}`);
    const id = `${lane}/${path}`;
    if (seen.has(id)) throw new Error(`duplicate ${id}`);
    seen.add(id);
    files.push({ lane: lane as Lane, path, key, sha256, size, mode });
  }
  for (const lane of Object.keys(lanes) as Lane[])
    if (!files.some((file) => file.lane === lane && file.path === ".revision"))
      throw new Error(`lane ${lane} has no .revision`);
  return { schema: 1, sha: m.sha, publishedAt: m.publishedAt, lanes, files };
}

/** Merges freshly built lanes over the previous manifest: untouched lanes keep their files. */
export function mergeManifest(
  previous: ServerManifest | undefined,
  sha: string,
  built: Partial<Record<Lane, ServerFile[]>>,
  publishedAt = new Date().toISOString(),
): ServerManifest {
  const lanes: ServerManifest["lanes"] = { ...previous?.lanes };
  const files: ServerFile[] = [];
  for (const lane of LANES) {
    const fresh = built[lane];
    if (fresh) {
      lanes[lane] = { sha };
      files.push(...fresh);
    } else if (previous?.lanes[lane]) {
      files.push(...previous.files.filter((file) => file.lane === lane));
    }
  }
  return parseManifest({ schema: 1, sha, publishedAt, lanes, files });
}
