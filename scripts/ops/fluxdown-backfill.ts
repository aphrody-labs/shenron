#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Automated FluxDown CDN + PostgreSQL DB Gap Backfill Pipeline.
 *
 * 1. Internal DB backfill (100% canonical relations, zero invented data):
 *    - `bot.db_character_variants.image` <- parent `bot.db_characters.image`
 *    - `bot.db_techniques.image`         <- creator `bot.db_characters.image`
 *    - `bot.db_manga_volumes.cover`      <- linked `bot.media_volumes.cover`
 *    - `bot.media_volumes.cover`         <- linked `bot.db_manga_volumes.cover`
 * 2. External-to-CDN mirroring via local FluxDown Rust engine (`http://127.0.0.1:17800`):
 *    - Downloads non-`cdn.dragonballfr.com` images across `db_episodes`, `db_sagas`, `db_games`,
 *      `db_databooks`, `CardCatalogCard`, and `db_news`
 *    - Validates real image magic bytes & MIME type (rejects HTML error pages / 0-byte responses)
 *    - Publishes content-addressed `_objects/<sha256>` + updates live R2 manifest shards
 *    - Rewrites DB image URLs to permanent `https://cdn.dragonballfr.com/assets/fluxdown/...`
 *
 * Usage:
 *   bun scripts/ops/fluxdown-backfill.ts --dry-run [--limit 50] [--tables episodes,sagas,games,databooks,cards,news]
 *   bun scripts/ops/fluxdown-backfill.ts --apply [--limit 100] [--concurrency 4]
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { SQL } from "bun";
import {
  type CdnItem,
  createStaticR2Client,
  livePrefix,
  mintClient,
  parseRcloneR2Section,
  publishItems,
} from "./web-engine-cdn";

export const CDN_ORIGIN = "https://cdn.dragonballfr.com";
const DEFAULT_FLUXDOWN_URL = "http://127.0.0.1:17800";
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const ROOT = resolve(import.meta.dir, "../..");

export interface MediaTargetSpec {
  key: "episodes" | "sagas" | "games" | "databooks" | "cards" | "news";
  schema: "bot" | "public";
  table: string;
  idColumn: string;
  urlColumn: string;
  visibleFilter: string;
}

export const MEDIA_TARGETS: readonly MediaTargetSpec[] = [
  {
    key: "episodes",
    schema: "bot",
    table: "db_episodes",
    idColumn: "id",
    urlColumn: "image",
    visibleFilter: "AND visible = true",
  },
  {
    key: "sagas",
    schema: "bot",
    table: "db_sagas",
    idColumn: "id",
    urlColumn: "image",
    visibleFilter: "AND visible = true",
  },
  {
    key: "games",
    schema: "bot",
    table: "db_games",
    idColumn: "id",
    urlColumn: "cover",
    visibleFilter: "AND visible = true",
  },
  {
    key: "databooks",
    schema: "bot",
    table: "db_databooks",
    idColumn: "id",
    urlColumn: "cover",
    visibleFilter: "AND visible = true",
  },
  {
    key: "cards",
    schema: "public",
    table: '"CardCatalogCard"',
    idColumn: "id",
    urlColumn: '"frontImageUrl"',
    visibleFilter: "",
  },
  {
    key: "news",
    schema: "bot",
    table: "db_news",
    idColumn: "id",
    urlColumn: "image",
    visibleFilter: "",
  },
] as const;

/** Detect canonical image MIME & extension from magic bytes (never trusts server headers blindly). */
export function sniffImageMagic(bytes: Uint8Array): { ext: string; mime: string } | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { ext: "png", mime: "image/png" };
  }
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return { ext: "gif", mime: "image/gif" };
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  // ISO BMFF AVIF (`....ftypavif` or `....ftypavis`)
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70 &&
    bytes[8] === 0x61 &&
    bytes[9] === 0x76 &&
    bytes[10] === 0x69
  ) {
    return { ext: "avif", mime: "image/avif" };
  }
  return null;
}

/** Deterministic content-addressed CDN path for a FluxDown-mirrored asset. */
export function buildFluxDownCdnPath(
  targetKey: MediaTargetSpec["key"],
  sha256: string,
  ext: string,
): string {
  return `/assets/fluxdown/${targetKey}/${sha256}.${ext}`;
}

/** Read the fallback `MANIFEST_PREFIX` declared in `deploy/cloudflare/wrangler.jsonc`. */
export function readWranglerManifestPrefix(root = ROOT): string {
  const wranglerPath = join(root, "deploy/cloudflare/wrangler.jsonc");
  const raw = readFileSync(wranglerPath, "utf8");
  const match = /"MANIFEST_PREFIX"\s*:\s*"([^"]+)"/.exec(raw);
  if (!match?.[1] || !/^_migration\/manifests\/[a-z0-9-]+\/$/.test(match[1])) {
    throw new Error("MANIFEST_PREFIX not found in deploy/cloudflare/wrangler.jsonc");
  }
  return match[1];
}

export interface FluxDownConfig {
  url: string;
  token: string;
  cliBin: string;
  stagingDir: string;
}

/** Check if the local FluxDown daemon is reachable. */
export async function pingFluxDown(url: string): Promise<boolean> {
  try {
    const res = await fetch(`${url.replace(/\/+$/, "")}/api/health`, {
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) return true;
  } catch {
    // fallback to CLI ping below
  }
  const bin = Bun.which("fluxdown");
  if (!bin) return false;
  const proc = Bun.spawnSync([bin, "--url", url, "ping"], { stdout: "pipe", stderr: "pipe" });
  return proc.exitCode === 0;
}

/** Extract the created task ID from `fluxdown --json add` output (returns `string[]` or `{ taskId }`). */
export function parseFluxDownTaskId(rawJson: string): string | undefined {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (Array.isArray(parsed)) {
      const first = parsed[0];
      if (typeof first === "string" && first.trim().length > 0) return first.trim();
      if (first && typeof first === "object") {
        const obj = first as { taskId?: string; id?: string };
        return obj.taskId ?? obj.id;
      }
      return undefined;
    }
    if (parsed && typeof parsed === "object") {
      const obj = parsed as {
        taskId?: string;
        id?: string;
        data?: { taskId?: string; id?: string };
      };
      return obj.taskId ?? obj.id ?? obj.data?.taskId ?? obj.data?.id;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/** Download a URL via the FluxDown Rust engine (`fluxdown add --dir ... --out ...`), returning raw bytes. */
export async function downloadViaFluxDown(
  sourceUrl: string,
  config: FluxDownConfig,
  fileBaseName: string,
): Promise<Uint8Array | null> {
  mkdirSync(config.stagingDir, { recursive: true });
  const targetFile = join(config.stagingDir, fileBaseName);
  rmSync(targetFile, { force: true });

  // Route through the running `fluxdown.service` daemon when a token is configured,
  // or fall back to the embedded `--local` engine when no daemon is running.
  const useDaemon = process.env.FLUXDOWN_USE_DAEMON !== "0" && Boolean(config.token);
  if (!useDaemon) {
    const res = Bun.spawnSync(
      [
        config.cliBin,
        "add",
        "--local",
        "--dir",
        config.stagingDir,
        "--out",
        fileBaseName,
        "--timeout",
        "25",
        sourceUrl,
      ],
      { stdout: "pipe", stderr: "pipe" },
    );
    if (res.exitCode !== 0 || !existsSync(targetFile)) {
      rmSync(targetFile, { force: true });
      return null;
    }
    const bytes = new Uint8Array(await Bun.file(targetFile).arrayBuffer());
    rmSync(targetFile, { force: true });
    if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return null;
    return bytes;
  }

  const add = Bun.spawnSync(
    [
      config.cliBin,
      "--url",
      config.url,
      "--token",
      config.token,
      "--json",
      "add",
      "--dir",
      config.stagingDir,
      "--out",
      fileBaseName,
      sourceUrl,
    ],
    { stdout: "pipe", stderr: "pipe" },
  );
  if (add.exitCode !== 0) return null;

  const taskId = parseFluxDownTaskId(add.stdout.toString());
  if (!taskId) return null;

  const watch = Bun.spawnSync(
    [
      config.cliBin,
      "--url",
      config.url,
      "--token",
      config.token,
      "--timeout",
      "25",
      "watch",
      taskId,
    ],
    { stdout: "pipe", stderr: "pipe" },
  );
  Bun.spawnSync([config.cliBin, "--url", config.url, "--token", config.token, "rm", taskId], {
    stdout: "ignore",
    stderr: "ignore",
  });

  if (watch.exitCode !== 0 || !existsSync(targetFile)) {
    rmSync(targetFile, { force: true });
    return null;
  }
  const bytes = new Uint8Array(await Bun.file(targetFile).arrayBuffer());
  rmSync(targetFile, { force: true });
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return null;
  return bytes;
}

/** Direct HTTP fallback when FluxDown CLI flags or transient task errors occur. */
export async function downloadDirect(sourceUrl: string): Promise<Uint8Array | null> {
  try {
    const res = await fetch(sourceUrl, {
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
      headers: { "User-Agent": "Shenron-FluxDown-Backfill/1.4.6" },
    });
    if (!res.ok) return null;
    const len = Number(res.headers.get("content-length") ?? "0");
    if (len > MAX_IMAGE_BYTES) {
      await res.body?.cancel();
      return null;
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return null;
    return bytes;
  } catch {
    return null;
  }
}

function readEnvFileVar(paths: readonly string[], key: string): string | undefined {
  for (const path of paths) {
    if (!existsSync(path)) continue;
    try {
      const content = readFileSync(path, "utf8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line.startsWith(`${key}=`)) continue;
        return line.slice(key.length + 1).replace(/^["']|["']$/g, "");
      }
    } catch {
      // skip unreadable env file
    }
  }
  return undefined;
}

async function resolveR2Client(): Promise<{ s3: Bun.S3Client; manifestPrefix: string }> {
  if (process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID) {
    const [s3, prefix] = await Promise.all([mintClient(process.env), livePrefix(process.env)]);
    return { s3, manifestPrefix: prefix };
  }
  if (process.env.R2_ENDPOINT && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY) {
    return {
      s3: createStaticR2Client({
        endpoint: process.env.R2_ENDPOINT,
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
      }),
      manifestPrefix: process.env.SHENRON_CDN_MANIFEST_PREFIX ?? readWranglerManifestPrefix(),
    };
  }
  const s3JsonPaths = [
    process.env.SHENRON_S3_CREDENTIALS_FILE,
    "/srv/shenron/data/bot/data/source-pipeline/credentials/s3.json",
  ].filter((p): p is string => Boolean(p));
  for (const s3Path of s3JsonPaths) {
    if (!existsSync(s3Path)) continue;
    try {
      const parsed = JSON.parse(readFileSync(s3Path, "utf8")) as {
        endpoint?: string;
        accessKeyId?: string;
        secretAccessKey?: string;
        sessionToken?: string;
        bucket?: string;
        region?: string;
      };
      if (parsed.endpoint && parsed.accessKeyId && parsed.secretAccessKey) {
        return {
          s3: new Bun.S3Client({
            endpoint: parsed.endpoint,
            accessKeyId: parsed.accessKeyId,
            secretAccessKey: parsed.secretAccessKey,
            ...(parsed.sessionToken ? { sessionToken: parsed.sessionToken } : {}),
            bucket: parsed.bucket ?? "shenron-cdn",
            region: parsed.region ?? "auto",
          }),
          manifestPrefix: process.env.SHENRON_CDN_MANIFEST_PREFIX ?? readWranglerManifestPrefix(),
        };
      }
    } catch {
      // skip unreadable s3.json
    }
  }
  const rclonePaths = [
    process.env.RCLONE_CONFIG,
    join(homedir(), ".config/rclone/rclone.conf"),
    "/home/ubuntu/.config/rclone/rclone.conf",
  ].filter((p): p is string => Boolean(p));
  for (const rclonePath of rclonePaths) {
    if (!existsSync(rclonePath)) continue;
    const creds = parseRcloneR2Section(readFileSync(rclonePath, "utf8"), "r2");
    if (creds) {
      return {
        s3: createStaticR2Client(creds),
        manifestPrefix: process.env.SHENRON_CDN_MANIFEST_PREFIX ?? readWranglerManifestPrefix(),
      };
    }
  }
  throw new Error(
    "No R2 credentials found (need CLOUDFLARE_API_TOKEN+CLOUDFLARE_ACCOUNT_ID, R2_* env vars, or ~/.config/rclone/rclone.conf [r2])",
  );
}

export async function runInternalDbBackfill(sql: SQL, apply: boolean) {
  const counts = {
    character_variants_from_characters: 0,
    techniques_from_creators: 0,
    manga_volumes_from_media: 0,
    media_volumes_from_manga: 0,
  };

  if (!apply) {
    const rows = await sql.unsafe<Array<{ metric: string; cnt: string }>>(`
      SELECT 'character_variants_from_characters' AS metric, count(*)::text AS cnt
      FROM bot.db_character_variants v
      JOIN bot.db_characters c ON c.id = v.character_id
      WHERE v.visible = true AND (v.image IS NULL OR trim(v.image) = '') AND c.image IS NOT NULL AND trim(c.image) <> ''
      UNION ALL
      SELECT 'techniques_from_creators', count(*)::text
      FROM bot.db_techniques t
      JOIN bot.db_characters c ON c.id = t.creator_id
      WHERE t.visible = true AND (t.image IS NULL OR trim(t.image) = '') AND c.image IS NOT NULL AND trim(c.image) <> ''
      UNION ALL
      SELECT 'manga_volumes_from_media', count(DISTINCT dv.id)::text
      FROM bot.db_manga_volumes dv
      JOIN bot.media_volumes mv ON mv.legacy_volume_id = dv.id
      WHERE dv.visible = true AND (dv.cover IS NULL OR trim(dv.cover) = '') AND mv.cover IS NOT NULL AND trim(mv.cover) <> ''
      UNION ALL
      SELECT 'media_volumes_from_manga', count(DISTINCT mv.id)::text
      FROM bot.media_volumes mv
      JOIN bot.db_manga_volumes dv ON dv.id = mv.legacy_volume_id
      WHERE mv.visible = true AND (mv.cover IS NULL OR trim(mv.cover) = '') AND dv.cover IS NOT NULL AND trim(dv.cover) <> '';
    `);
    for (const row of rows) {
      counts[row.metric as keyof typeof counts] = Number(row.cnt);
    }
    return counts;
  }

  const r1 = await sql.unsafe<Array<{ id: number }>>(`
    UPDATE bot.db_character_variants v
    SET image = c.image
    FROM bot.db_characters c
    WHERE v.character_id = c.id
      AND v.visible = true
      AND (v.image IS NULL OR trim(v.image) = '')
      AND c.image IS NOT NULL AND trim(c.image) <> ''
    RETURNING v.id;
  `);
  counts.character_variants_from_characters = r1.length;

  const r2 = await sql.unsafe<Array<{ id: number }>>(`
    UPDATE bot.db_techniques t
    SET image = c.image
    FROM bot.db_characters c
    WHERE t.creator_id = c.id
      AND t.visible = true
      AND (t.image IS NULL OR trim(t.image) = '')
      AND c.image IS NOT NULL AND trim(c.image) <> ''
    RETURNING t.id;
  `);
  counts.techniques_from_creators = r2.length;

  const r3 = await sql.unsafe<Array<{ id: number }>>(`
    UPDATE bot.db_manga_volumes dv
    SET cover = mv.cover
    FROM bot.media_volumes mv
    WHERE mv.legacy_volume_id = dv.id
      AND dv.visible = true
      AND (dv.cover IS NULL OR trim(dv.cover) = '')
      AND mv.cover IS NOT NULL AND trim(mv.cover) <> ''
    RETURNING dv.id;
  `);
  counts.manga_volumes_from_media = r3.length;

  const r4 = await sql.unsafe<Array<{ id: number }>>(`
    UPDATE bot.media_volumes mv
    SET cover = dv.cover
    FROM bot.db_manga_volumes dv
    WHERE mv.legacy_volume_id = dv.id
      AND mv.visible = true
      AND (mv.cover IS NULL OR trim(mv.cover) = '')
      AND dv.cover IS NOT NULL AND trim(dv.cover) <> ''
    RETURNING mv.id;
  `);
  counts.media_volumes_from_manga = r4.length;

  return counts;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const skipInternal = args.includes("--skip-internal");
  const skipCdn = args.includes("--skip-cdn");
  const opt = (name: string, fallback?: string): string | undefined => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : fallback;
  };
  const limit = Math.max(1, Number(opt("--limit", "100")));
  const concurrency = Math.min(8, Math.max(1, Number(opt("--concurrency", "4"))));
  const selectedKeys = new Set(
    (opt("--tables", "episodes,sagas,games,databooks,cards,news") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );

  const dbUrl =
    process.env.DATABASE_URL ??
    readEnvFileVar(
      ["/etc/shenron/shenron.env", "/etc/shenron/server.env", "/etc/shenron/bot.env"],
      "DATABASE_URL",
    );
  if (!dbUrl) throw new Error("DATABASE_URL is required (env or /etc/shenron/*.env)");

  const fluxUrl = process.env.FLUXDOWN_URL ?? DEFAULT_FLUXDOWN_URL;
  const fluxToken =
    process.env.FLUXDOWN_TOKEN ?? readEnvFileVar(["/etc/shenron/fluxdown.env"], "FLUXDOWN_TOKEN");
  const fluxCli = Bun.which("fluxdown") ?? "/usr/local/bin/fluxdown";
  const fluxAlive = Boolean(fluxToken && existsSync(fluxCli) && (await pingFluxDown(fluxUrl)));

  const sql = new SQL(dbUrl);
  const report = {
    mode: apply ? "apply" : "dry-run",
    fluxdownActive: fluxAlive,
    internalBackfill: skipInternal ? null : await runInternalDbBackfill(sql, apply),
    cdnBackfill: {} as Record<
      string,
      {
        candidates: number;
        viaFluxDown: number;
        viaDirectFallback: number;
        published: number;
        updatedDb: number;
        deadUrls: number;
        errors: number;
      }
    >,
  };

  if (!skipCdn) {
    const r2 = apply ? await resolveR2Client() : null;
    const stagingDir = join(
      existsSync("/var/lib/fluxdown/downloads") ? "/var/lib/fluxdown/downloads" : "/tmp",
      `shenron-backfill-${Date.now()}`,
    );
    const fluxConfig: FluxDownConfig = {
      url: fluxUrl,
      token: fluxToken ?? "",
      cliBin: fluxCli,
      stagingDir,
    };

    try {
      for (const spec of MEDIA_TARGETS) {
        if (!selectedKeys.has(spec.key)) continue;
        const rows = await sql.unsafe<Array<{ id: string; url: string }>>(`
          SELECT ${spec.idColumn}::text AS id, ${spec.urlColumn} AS url
          FROM ${spec.schema}.${spec.table}
          WHERE ${spec.urlColumn} LIKE 'http%'
            AND ${spec.urlColumn} NOT LIKE '%cdn.dragonballfr.com%'
            ${spec.visibleFilter}
          ORDER BY ${spec.idColumn} ASC
          LIMIT ${limit};
        `);

        const stats = {
          candidates: rows.length,
          viaFluxDown: 0,
          viaDirectFallback: 0,
          published: 0,
          updatedDb: 0,
          deadUrls: 0,
          errors: 0,
        };
        report.cdnBackfill[spec.key] = stats;
        if (!apply || rows.length === 0 || !r2) continue;

        // Deduplicate by source URL so identical YouTube/CDN URLs are downloaded once.
        const byUrl = new Map<string, string[]>();
        for (const row of rows) {
          byUrl.set(row.url, [...(byUrl.get(row.url) ?? []), row.id]);
        }
        const uniqueUrls = [...byUrl.keys()];
        const itemsByUrl = new Map<string, CdnItem>();
        const cdnItems: CdnItem[] = [];
        let cursor = 0;

        await Promise.all(
          Array.from({ length: concurrency }, async () => {
            while (cursor < uniqueUrls.length) {
              const idx = cursor++;
              const url = uniqueUrls[idx]!;
              let bytes: Uint8Array | null = null;
              if (fluxAlive) {
                bytes = await downloadViaFluxDown(url, fluxConfig, `${spec.key}-${idx}.bin`);
                if (bytes) stats.viaFluxDown++;
              }
              if (!bytes) {
                bytes = await downloadDirect(url);
                if (bytes) stats.viaDirectFallback++;
              }
              if (!bytes) {
                stats.deadUrls++;
                continue;
              }
              const magic = sniffImageMagic(bytes);
              if (!magic) {
                stats.deadUrls++;
                continue;
              }
              const sha256 = createHash("sha256").update(bytes).digest("hex");
              const path = buildFluxDownCdnPath(spec.key, sha256, magic.ext);
              const item: CdnItem = { path, sha256, bytes, contentType: magic.mime };
              itemsByUrl.set(url, item);
              cdnItems.push(item);
            }
          }),
        );

        if (cdnItems.length === 0) continue;
        const { live, failed } = await publishItems(r2.s3, cdnItems, r2.manifestPrefix);
        const liveSet = new Set(live);
        stats.published = live.length;
        stats.errors += failed.length;

        for (const [sourceUrl, item] of itemsByUrl) {
          if (!liveSet.has(item.path)) continue;
          const cdnUrl = `${CDN_ORIGIN}${item.path}`;
          const ids = byUrl.get(sourceUrl) ?? [];
          for (const id of ids) {
            await sql.unsafe(
              `UPDATE ${spec.schema}.${spec.table} SET ${spec.urlColumn} = $1 WHERE ${spec.idColumn}::text = $2`,
              [cdnUrl, id],
            );
            stats.updatedDb++;
          }
        }
      }
    } finally {
      rmSync(stagingDir, { recursive: true, force: true });
    }
  }

  await sql.close();
  console.log(JSON.stringify(report, null, 2));
}
