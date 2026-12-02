// SPDX-License-Identifier: Apache-2.0
/**
 * Single resolver of the R2 (S3) credentials used by the release scripts:
 *
 * 1. `SHENRON_S3_*` (and the aliases of `CLOUD_ENV_ALIASES` in packages/config) from the
 *    environment.
 * 2. Otherwise, when the caller names a grant (prefixes + permission), a temporary R2 credential
 *    issued by `.cloudflare/cli/s3-profile.ts` under the Cloudflare API token
 *    (`CLOUDFLARE_API_TOKEN` or `CLOUDFLARE_API_TOKEN_FILE`), scoped to those prefixes only and
 *    optionally cached in a root-only file until ten minutes before expiry.
 * 3. Otherwise S3 keys derived from that API token itself (R2 accepts the token id as access key and the
 *    SHA-256 of the token value as secret), with the permissions of the token.
 * 4. Otherwise an explicit s3-profile.ts JSON profile (`SHENRON_S3_PROFILE`).
 *
 * Values are never printed; `describeS3` only says where the credentials came from.
 */
import { chmod, mkdir, rename } from "node:fs/promises";
import { dirname } from "node:path";
import { CLOUD_ENV_ALIASES } from "@aphrody/shenron-config/env";
import { readToken } from "../../.cloudflare/cli/cloudflare-ops";
import { issueTemporaryCredential } from "../../.cloudflare/cli/s3-profile";

/** R2 bucket behind cdn.dragonballfr.com (infra/cloudflare.json `workers.cdn.r2Bucket`). */
export const DEFAULT_BUCKET = "shenron-cdn";

export interface S3Grant {
  prefixes: string[];
  permission: "object-read-only" | "object-read-write";
  /** Root-only JSON cache of the issued credential (reused until ten minutes before expiry). */
  cacheFile?: string;
}

export interface S3Config {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
  source: "env" | "grant" | "token" | "profile";
}

type Env = Record<string, string | undefined>;

function pick(env: Env, names: readonly string[]): string | undefined {
  for (const name of names) {
    const value = env[name]?.trim();
    if (value) return value;
  }
  return undefined;
}

/** Credentials from `SHENRON_S3_*` (or aliases); `CLOUDFLARE_ACCOUNT_ID` derives the R2 endpoint. */
export function s3FromEnv(env: Env = process.env): S3Config | undefined {
  const accessKeyId = pick(env, CLOUD_ENV_ALIASES.s3AccessKeyId);
  const secretAccessKey = pick(env, CLOUD_ENV_ALIASES.s3SecretAccessKey);
  const bucket = pick(env, CLOUD_ENV_ALIASES.s3Bucket);
  const account = pick(env, CLOUD_ENV_ALIASES.cloudflareAccountId);
  const endpoint =
    pick(env, CLOUD_ENV_ALIASES.s3Endpoint) ??
    (account ? `https://${account}.r2.cloudflarestorage.com` : undefined);
  if (!accessKeyId || !secretAccessKey || !bucket || !endpoint) return undefined;
  return {
    endpoint,
    region: pick(env, CLOUD_ENV_ALIASES.s3Region) ?? "auto",
    bucket,
    accessKeyId,
    secretAccessKey,
    sessionToken: env.SHENRON_S3_SESSION_TOKEN?.trim() || undefined,
    source: "env",
  };
}

/** Credentials from the s3-profile.ts JSON profile; an expired profile is refused. */
export async function s3FromProfile(path: string): Promise<S3Config | undefined> {
  const file = Bun.file(path);
  if (!(await file.exists())) return undefined;
  const p = (await file.json()) as Partial<Record<string, string>>;
  if (!p.endpoint || !p.bucket || !p.accessKeyId || !p.secretAccessKey) return undefined;
  if (p.expiresAt && Date.parse(p.expiresAt) <= Date.now())
    throw new Error(`S3 profile ${path} expired; shenron-cloudflare-s3-renew.timer must renew it`);
  return {
    endpoint: p.endpoint,
    region: p.region ?? "auto",
    bucket: p.bucket,
    accessKeyId: p.accessKeyId,
    secretAccessKey: p.secretAccessKey,
    sessionToken: p.sessionToken || undefined,
    source: "profile",
  };
}

async function accountAndBucket(
  env: Env,
): Promise<{ accountId: string; bucket: string } | undefined> {
  let accountId = pick(env, CLOUD_ENV_ALIASES.cloudflareAccountId);
  let bucket = pick(env, CLOUD_ENV_ALIASES.s3Bucket);
  const manifest = env.CLOUDFLARE_MANIFEST?.trim();
  if ((!accountId || !bucket) && manifest && (await Bun.file(manifest).exists())) {
    const m = (await Bun.file(manifest).json()) as { accountId?: string; bucket?: string };
    accountId ??= m.accountId;
    bucket ??= m.bucket;
  }
  if (!accountId || !/^[a-f0-9]{32}$/.test(accountId)) return undefined;
  return { accountId, bucket: bucket ?? DEFAULT_BUCKET };
}

async function cachedGrant(grant: S3Grant): Promise<S3Config | undefined> {
  if (!grant.cacheFile || !(await Bun.file(grant.cacheFile).exists())) return undefined;
  const cached = (await Bun.file(grant.cacheFile).json()) as S3Config & {
    prefixes?: string[];
    permission?: string;
    expiresAt?: string;
  };
  const fresh = Date.parse(cached.expiresAt ?? "") - Date.now() > 600_000;
  const same =
    JSON.stringify(cached.prefixes) === JSON.stringify(grant.prefixes) &&
    cached.permission === grant.permission;
  return fresh && same ? { ...cached, source: "grant" } : undefined;
}

/** Issues (or reuses from cache) a temporary R2 credential limited to `grant`. */
export async function s3FromGrant(
  grant: S3Grant,
  env: Env = process.env,
): Promise<S3Config | undefined> {
  const cached = await cachedGrant(grant);
  if (cached) return cached;
  const token =
    env.CLOUDFLARE_API_TOKEN?.trim() || (await readToken(env.CLOUDFLARE_API_TOKEN_FILE?.trim()));
  const target = await accountAndBucket(env);
  if (!token || !target) return undefined;
  const profile = await issueTemporaryCredential(target, token, (parentAccessKeyId) => ({
    bucket: target.bucket,
    parentAccessKeyId,
    permission: grant.permission,
    ttlSeconds: 3600,
    prefixes: grant.prefixes,
  }));
  if (!profile.accessKeyId || !profile.secretAccessKey) return undefined;
  if (grant.cacheFile) {
    await mkdir(dirname(grant.cacheFile), { recursive: true, mode: 0o700 });
    const tmp = `${grant.cacheFile}.next`;
    await Bun.write(tmp, JSON.stringify(profile));
    await chmod(tmp, 0o600);
    await rename(tmp, grant.cacheFile);
  }
  return { ...profile, sessionToken: profile.sessionToken || undefined, source: "grant" };
}

/** S3 keys of the Cloudflare API token: token id as access key, SHA-256 of the token as secret. */
export async function s3FromToken(env: Env = process.env): Promise<S3Config | undefined> {
  const token =
    env.CLOUDFLARE_API_TOKEN?.trim() || (await readToken(env.CLOUDFLARE_API_TOKEN_FILE?.trim()));
  const target = await accountAndBucket(env);
  if (!token || !target) return undefined;
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${target.accountId}/tokens/verify`,
    { headers: { authorization: `Bearer ${token}` } },
  );
  const body = (await res.json()) as {
    success?: boolean;
    result?: { id?: string; status?: string };
  };
  const id = body.result?.id;
  if (!res.ok || !body.success || body.result?.status !== "active" || !id) return undefined;
  return {
    endpoint: `https://${target.accountId}.r2.cloudflarestorage.com`,
    region: "auto",
    bucket: target.bucket,
    accessKeyId: id,
    secretAccessKey: new Bun.CryptoHasher("sha256").update(token).digest("hex"),
    source: "token",
  };
}

export async function resolveS3(
  env: Env = process.env,
  grant?: S3Grant,
): Promise<S3Config | undefined> {
  const fromEnv = s3FromEnv(env);
  if (fromEnv) return fromEnv;
  const fromGrant = grant ? await s3FromGrant(grant, env).catch(() => undefined) : undefined;
  if (fromGrant) return fromGrant;
  const fromToken = await s3FromToken(env).catch(() => undefined);
  if (fromToken) return fromToken;
  const profile = env.SHENRON_S3_PROFILE?.trim();
  return profile ? await s3FromProfile(profile) : undefined;
}

export function s3Client(config: S3Config): Bun.S3Client {
  return new Bun.S3Client({
    endpoint: config.endpoint,
    region: config.region,
    bucket: config.bucket,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    sessionToken: config.sessionToken,
  });
}

export function describeS3(config: S3Config | undefined): string {
  return config ? `${config.source}:${config.bucket}` : "missing";
}

/** Streaming SHA-256 of a local file. */
export async function sha256File(path: string): Promise<string> {
  const hasher = new Bun.CryptoHasher("sha256");
  for await (const chunk of Bun.file(path).stream()) hasher.update(chunk);
  return hasher.digest("hex");
}
