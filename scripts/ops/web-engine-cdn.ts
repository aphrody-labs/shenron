// SPDX-License-Identifier: Apache-2.0
/**
 * Additive publication to the Shenron CDN (Worker + R2 `shenron-cdn`).
 *
 * The Worker serves `/path` from `_migration/manifests/<sha256(path)[0:2]>.json` ({path: {sha256,size,contentType,
 * cacheControl}}) and the object `_objects/<sha256>` carrying `customMetadata.sha256`. This module writes new objects
 * and adds new manifest entries only: an existing path or object is never replaced. It mints a one-hour R2 temporary
 * credential from CLOUDFLARE_API_TOKEN, limited to `_objects/` and `_migration/`, as deploy/cloudflare/cli/s3-profile.ts.
 */
import { createHash, createHmac } from "node:crypto";

const BUCKET = "shenron-cdn";
const CACHE = "public, max-age=31536000, immutable";

export const MEDIA_MIME_TO_EXT: Readonly<Record<string, string>> = Object.freeze({
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "application/vnd.apple.mpegurl": "m3u8",
  "application/x-mpegurl": "m3u8",
  "audio/mpegurl": "m3u8",
  "text/vtt": "vtt",
  "application/x-subrip": "srt",
  "text/srt": "srt",
  "model/gltf-binary": "glb",
  "model/gltf+json": "gltf",
});

export const MEDIA_EXT_TO_MIME: Readonly<Record<string, string>> = Object.freeze({
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  mp4: "video/mp4",
  webm: "video/webm",
  m3u8: "application/vnd.apple.mpegurl",
  vtt: "text/vtt",
  srt: "application/x-subrip",
  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
});

export function resolveMediaExtension(
  contentType: string,
  url: string,
): { ext: string; mime: string } | null {
  const cleanType = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (cleanType && MEDIA_MIME_TO_EXT[cleanType]) {
    return { ext: MEDIA_MIME_TO_EXT[cleanType]!, mime: cleanType };
  }
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    const match = /\.([a-z0-9]{2,5})$/.exec(pathname);
    const ext = match?.[1];
    if (ext && MEDIA_EXT_TO_MIME[ext]) {
      return { ext: ext === "jpeg" ? "jpg" : ext, mime: MEDIA_EXT_TO_MIME[ext]! };
    }
  } catch {
    // ignore malformed URL
  }
  return null;
}

export interface CdnItem {
  path: string;
  sha256: string;
  bytes: Uint8Array;
  contentType: string;
}

export async function mintClient(env = process.env): Promise<Bun.S3Client> {
  const token = env.CLOUDFLARE_API_TOKEN;
  const account = env.CLOUDFLARE_ACCOUNT_ID;
  if (!token || !account)
    throw new Error(
      "CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are required (source ~/.shenron/config/cloudflare.env)",
    );
  const call = async (path: string, init?: RequestInit) => {
    const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
      ...init,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    });
    const json = (await response.json()) as {
      success: boolean;
      result: Record<string, unknown>;
      errors?: { message: string }[];
    };
    if (!json.success)
      throw new Error(`cloudflare ${path}: ${json.errors?.[0]?.message ?? response.status}`);
    return json.result;
  };
  const verify = await call("/user/tokens/verify");
  const grant = await call(`/accounts/${account}/r2/temp-access-credentials`, {
    method: "POST",
    body: JSON.stringify({
      bucket: BUCKET,
      parentAccessKeyId: String(verify.id),
      permission: "object-read-write",
      ttlSeconds: 3600,
      prefixes: ["_objects/", "_migration/"],
    }),
  });
  const credentials = {
    endpoint: `https://${account}.r2.cloudflarestorage.com`,
    accessKeyId: String(grant.accessKeyId),
    secretAccessKey: String(grant.secretAccessKey),
    sessionToken: String(grant.sessionToken),
  };
  const client = new Bun.S3Client({ ...credentials, region: "auto", bucket: BUCKET });
  signing.set(client, credentials);
  return client;
}

interface Credentials {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
}
const signing = new WeakMap<Bun.S3Client, Credentials>();
const hmac = (key: Buffer | string, data: string) =>
  createHmac("sha256", key).update(data).digest();

/**
 * Create an S3 client backed by direct static R2 credentials (from environment variables
 * `R2_ENDPOINT` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` or an rclone config `[r2]` section).
 */
export function createStaticR2Client(creds: {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
}): Bun.S3Client {
  const normalized: Credentials = {
    endpoint: creds.endpoint.replace(/\/+$/, ""),
    accessKeyId: creds.accessKeyId,
    secretAccessKey: creds.secretAccessKey,
  };
  const client = new Bun.S3Client({ ...normalized, region: "auto", bucket: BUCKET });
  signing.set(client, normalized);
  return client;
}

/** Parse static R2 credentials from an rclone INI file (`[r2]` section). */
export function parseRcloneR2Section(iniText: string, section = "r2"): Credentials | null {
  let inSection = false;
  const values: Record<string, string> = {};
  for (const rawLine of iniText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) continue;
    if (line.startsWith("[") && line.endsWith("]")) {
      inSection = line.slice(1, -1).trim() === section;
      continue;
    }
    if (!inSection) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    values[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
  }
  if (!values.endpoint || !values.access_key_id || !values.secret_access_key) return null;
  return {
    endpoint: values.endpoint.replace(/\/+$/, ""),
    accessKeyId: values.access_key_id,
    secretAccessKey: values.secret_access_key,
  };
}

/**
 * PUT with user metadata. Bun.S3Client.write does not send x-amz-meta-* headers, and the Worker and the origin
 * verify `x-amz-meta-sha256`, so objects are written with a SigV4-signed request that covers those headers.
 */
export async function putObject(
  s3: Bun.S3Client,
  key: string,
  bytes: Uint8Array | string,
  headers: Record<string, string>,
) {
  const creds = signing.get(s3);
  if (!creds) throw new Error("client was not created by mintClient or createStaticR2Client");
  const body = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  const url = new URL(
    `${creds.endpoint}/${BUCKET}/${key.split("/").map(encodeURIComponent).join("/")}`,
  );
  const now = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = now.slice(0, 8);
  const payload = createHash("sha256").update(body).digest("hex");
  const all: Record<string, string> = {
    ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
    host: url.host,
    "x-amz-content-sha256": payload,
    "x-amz-date": now,
    ...(creds.sessionToken ? { "x-amz-security-token": creds.sessionToken } : {}),
  };
  const names = Object.keys(all).toSorted();
  const canonical = [
    "PUT",
    url.pathname,
    "",
    ...names.map((n) => `${n}:${all[n]!.trim()}`),
    "",
    names.join(";"),
    payload,
  ].join("\n");
  const scope = `${day}/auto/s3/aws4_request`;
  const toSign = [
    "AWS4-HMAC-SHA256",
    now,
    scope,
    createHash("sha256").update(canonical).digest("hex"),
  ].join("\n");
  const signingKey = hmac(
    hmac(hmac(hmac(`AWS4${creds.secretAccessKey}`, day), "auto"), "s3"),
    "aws4_request",
  );
  const signature = createHmac("sha256", signingKey).update(toSign).digest("hex");
  const { host: _host, ...send } = all;
  const response = await fetch(url, {
    method: "PUT",
    body: body as unknown as BodyInit,
    headers: {
      ...send,
      authorization: `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${scope}, SignedHeaders=${names.join(";")}, Signature=${signature}`,
    },
    signal: AbortSignal.timeout(900_000),
  });
  if (!response.ok)
    throw new Error(`put ${key}: ${response.status} ${(await response.text()).slice(0, 80)}`);
}

/** The manifest prefix the deployed Worker reads (its MANIFEST_PREFIX binding). */
export async function livePrefix(env = process.env): Promise<string> {
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/workers/scripts/shenron-cdn/settings`,
    { headers: { authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}` } },
  );
  const json = (await response.json()) as {
    result?: { bindings?: { name: string; text?: string }[] };
  };
  const prefix = json.result?.bindings?.find((b) => b.name === "MANIFEST_PREFIX")?.text;
  if (!prefix || !/^_migration\/manifests\/[a-z0-9-]+\/$/.test(prefix))
    throw new Error("Worker MANIFEST_PREFIX unavailable");
  return prefix;
}

export function shardOf(path: string): string {
  return createHash("sha256").update(path).digest("hex").slice(0, 2);
}

export function manifestEntry(item: CdnItem) {
  return {
    sha256: item.sha256,
    size: item.bytes.length,
    contentType: item.contentType,
    cacheControl: CACHE,
  };
}

/** True when the stored object carries the sha256 metadata the Worker and the origin verify. */
export async function hasMeta(s3: Bun.S3Client, key: string, sha256: string): Promise<boolean> {
  const response = await fetch(s3.presign(key, { method: "HEAD", expiresIn: 120 }), {
    method: "HEAD",
  });
  return response.ok && response.headers.get("x-amz-meta-sha256") === sha256;
}

/** Rewrites an object that lacks its sha256 metadata, reading the bytes back from R2. Returns true when fixed. */
export async function repairObject(
  s3: Bun.S3Client,
  item: Omit<CdnItem, "bytes">,
): Promise<boolean> {
  const key = `_objects/${item.sha256}`;
  if (await hasMeta(s3, key, item.sha256)) return false;
  const bytes = new Uint8Array(await s3.file(key).arrayBuffer());
  if (createHash("sha256").update(bytes).digest("hex") !== item.sha256)
    throw new Error("stored bytes differ from their address");
  await putObject(s3, key, bytes, {
    "content-type": item.contentType,
    "cache-control": CACHE,
    "x-amz-meta-sha256": item.sha256,
  });
  return true;
}

/** Writes objects, then adds entries to their manifest shards. Returns the paths that are now live. */
export async function publishItems(
  s3: Bun.S3Client,
  items: CdnItem[],
  prefix: string,
  log: (message: string) => void = () => {},
) {
  const live: string[] = [];
  const failed: { path: string; error: string }[] = [];
  const stored: CdnItem[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (next < items.length) {
        const item = items[next++]!;
        const key = `_objects/${item.sha256}`;
        try {
          if (!(await s3.exists(key)) || !(await hasMeta(s3, key, item.sha256))) {
            await putObject(s3, key, item.bytes, {
              "content-type": item.contentType,
              "cache-control": CACHE,
              "x-amz-meta-sha256": item.sha256,
            });
          }
          stored.push(item);
        } catch (error) {
          failed.push({ path: item.path, error: String((error as Error).message).slice(0, 100) });
        }
      }
    }),
  );
  const shards = new Map<string, CdnItem[]>();
  for (const item of stored)
    shards.set(shardOf(item.path), [...(shards.get(shardOf(item.path)) ?? []), item]);
  for (const [shard, entries] of shards) {
    const key = `${prefix}${shard}.json`;
    try {
      const file = s3.file(key);
      const manifest = ((await file.exists()) ? await file.json() : {}) as Record<string, unknown>;
      let added = 0;
      for (const item of entries) {
        if (Object.hasOwn(manifest, item.path)) {
          live.push(item.path);
          continue;
        }
        manifest[item.path] = manifestEntry(item);
        added++;
        live.push(item.path);
      }
      if (added) {
        const text = JSON.stringify(manifest);
        const sha = createHash("sha256").update(text).digest("hex");
        await putObject(s3, key, text, {
          "content-type": "application/json",
          "cache-control": "no-store",
          "x-amz-meta-sha256": sha,
        });
        log(`shard ${shard}: +${added}`);
      }
    } catch (error) {
      for (const item of entries)
        failed.push({
          path: item.path,
          error: `manifest ${shard}: ${String((error as Error).message).slice(0, 80)}`,
        });
    }
  }
  return { live, failed };
}
