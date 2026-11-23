// SPDX-License-Identifier: Apache-2.0
/**
 * Optional native `Bun.S3Client` helper for Garage / Cloudflare R2 CDN presigning.
 *
 * Uses synchronous local SigV4 via `Bun.S3Client.prototype.presign` (zero network I/O).
 * Returns `null` cleanly when S3 credentials are not configured in the environment.
 */

export interface S3CdnConfig {
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  endpoint: string;
  region: string;
}

export interface S3CdnClient {
  readonly bucket: string;
  readonly endpoint: string;
  readonly region: string;
  presign(key: string, options?: { expiresIn?: number; method?: "GET" | "HEAD" | "PUT" }): string;
}

function firstEnv(
  env: Readonly<Record<string, string | undefined>>,
  names: readonly string[],
): string | null {
  for (const name of names) {
    const val = env[name]?.trim();
    if (val) return val;
  }
  return null;
}

export function resolveS3CdnConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
): S3CdnConfig | null {
  const accessKeyId = firstEnv(env, [
    "SHENRON_S3_ACCESS_KEY_ID",
    "GARAGE_ACCESS_KEY_ID",
    "R2_ACCESS_KEY_ID",
    "S3_ACCESS_KEY_ID",
  ]);
  const secretAccessKey = firstEnv(env, [
    "SHENRON_S3_SECRET_ACCESS_KEY",
    "GARAGE_SECRET_ACCESS_KEY",
    "R2_SECRET_ACCESS_KEY",
    "S3_SECRET_ACCESS_KEY",
  ]);
  const bucket = firstEnv(env, [
    "SHENRON_S3_BUCKET",
    "GARAGE_BUCKET",
    "R2_BUCKET",
    "S3_BUCKET",
  ]);
  const endpoint = firstEnv(env, [
    "SHENRON_S3_ENDPOINT",
    "GARAGE_ENDPOINT",
    "R2_ENDPOINT",
    "S3_ENDPOINT",
  ]);
  if (!accessKeyId || !secretAccessKey || !bucket || !endpoint) return null;
  const region =
    firstEnv(env, ["SHENRON_S3_REGION", "GARAGE_REGION", "R2_REGION", "S3_REGION"]) ?? "garage";
  return { accessKeyId, secretAccessKey, bucket, endpoint, region };
}

/** Create a native `Bun.S3Client` wrapper when Garage/R2 env vars are configured, else `null`. */
export function createS3CdnClient(
  env: Readonly<Record<string, string | undefined>> = process.env,
): S3CdnClient | null {
  const cfg = resolveS3CdnConfig(env);
  if (!cfg) return null;
  const client = new Bun.S3Client({
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    bucket: cfg.bucket,
    endpoint: cfg.endpoint,
    region: cfg.region,
  });
  return {
    bucket: cfg.bucket,
    endpoint: cfg.endpoint,
    region: cfg.region,
    presign(key, options = {}) {
      const normalizedKey = key.replace(/^\/+/, "");
      return client.presign(normalizedKey, {
        expiresIn: options.expiresIn ?? 300,
        method: options.method ?? "GET",
      });
    },
  };
}
