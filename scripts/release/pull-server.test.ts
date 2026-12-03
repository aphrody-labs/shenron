// SPDX-License-Identifier: Apache-2.0
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { lstat, mkdir, mkdtemp, readlink, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { currentSha, pull, type Host, type Store } from "./pull-server";
import { walkStage } from "./publish-server";
import {
  mergeManifest,
  objectKey,
  parseManifest,
  type Lane,
  type ServerFile,
} from "./server-manifest";
import { sha256File } from "./s3";

const SHA_A = "a".repeat(40);
const SHA_B = "b".repeat(40);

let work: string;
let bucket: string;
let root: string;
let unitDir: string;

beforeEach(async () => {
  work = await mkdtemp(join(tmpdir(), "shenron-pull-test-"));
  bucket = join(work, "bucket");
  root = join(work, "opt");
  unitDir = join(work, "units");
  await mkdir(bucket, { recursive: true });
  await mkdir(unitDir, { recursive: true });
});
afterEach(async () => {
  await rm(work, { recursive: true, force: true });
});

/** Publishes a staged lane tree into the fake bucket, returning its manifest entries. */
async function publishLane(lane: Lane, sha: string, tree: Record<string, string>) {
  const stage = join(work, `stage-${lane}-${sha}`);
  for (const [path, body] of Object.entries({ ...tree, ".revision": `${sha}\n` })) {
    await Bun.write(join(stage, path), body);
  }
  const files: ServerFile[] = [];
  for (const file of await walkStage(stage)) {
    const key = objectKey(sha, lane, file.path);
    await Bun.write(join(bucket, key), Bun.file(file.source));
    files.push({
      lane,
      path: file.path,
      key,
      sha256: await sha256File(file.source),
      size: Bun.file(file.source).size,
      mode: file.path === "shenron" ? 0o755 : file.mode,
    });
  }
  return files;
}

function store(latest: unknown): Store {
  return {
    latest: async () => latest,
    download: async (key, destination) => {
      await Bun.write(destination, Bun.file(join(bucket, key)));
    },
  };
}

function host(healthy: boolean, calls: string[][] = []): Host {
  return {
    systemctl: async (args) => {
      calls.push(args);
    },
    healthy: async () => healthy,
  };
}

const rustTree = (tag: string) => ({
  shenron: `bin-${tag}`,
  "native/libshenron_ffi.so": `ffi-${tag}`,
  "infra/systemd/shenron.service": `[Service]\n# ${tag}\n`,
  "infra/systemd/shenron-pull.timer": `[Timer]\n# ${tag}\n`,
});

describe("server manifest", () => {
  test("rejects traversal, foreign keys and lanes without .revision", () => {
    const base = {
      schema: 1,
      sha: SHA_A,
      publishedAt: new Date().toISOString(),
      lanes: { rust: { sha: SHA_A } },
      files: [
        {
          lane: "rust",
          path: ".revision",
          key: objectKey(SHA_A, "rust", ".revision"),
          sha256: "0".repeat(64),
          size: 41,
          mode: 0o644,
        },
      ],
    };
    expect(parseManifest(base).lanes.rust?.sha).toBe(SHA_A);
    const evil = (patch: Record<string, unknown>) => ({
      ...base,
      files: [...base.files, { ...base.files[0], ...patch }],
    });
    expect(() =>
      parseManifest(evil({ path: "../etc/passwd", key: "server/x/../etc/passwd" })),
    ).toThrow();
    expect(() => parseManifest(evil({ path: "shenron", key: "_objects/shenron" }))).toThrow();
    expect(() =>
      parseManifest(evil({ path: "shenron", key: "server/a/rust/shenron", mode: 0o4755 })),
    ).toThrow();
    expect(() => parseManifest({ ...base, files: [] })).toThrow(/revision/);
  });

  test("an unpublished lane keeps the files of the previous manifest", async () => {
    const bot = await publishLane("bot", SHA_A, { "shenron-bot": "bot" });
    const rustA = await publishLane("rust", SHA_A, rustTree("a"));
    const first = mergeManifest(undefined, SHA_A, { rust: rustA, bot });
    const rustB = await publishLane("rust", SHA_B, rustTree("b"));
    const second = mergeManifest(first, SHA_B, { rust: rustB });
    expect(second.lanes).toEqual({ rust: { sha: SHA_B }, bot: { sha: SHA_A } });
    expect(second.files.filter((f) => f.lane === "bot")).toEqual(bot);
  });
});

describe("pull-server", () => {
  test("activates a lane, links the composite current and installs its units", async () => {
    const calls: string[][] = [];
    const manifest = mergeManifest(undefined, SHA_A, {
      rust: await publishLane("rust", SHA_A, rustTree("a")),
      bot: await publishLane("bot", SHA_A, { "shenron-bot": "bot", "share/x.png": "png" }),
    });
    const results = await pull({ root, unitDir, store: store(manifest), host: host(true, calls) });
    expect(results.map((r) => r.status)).toEqual(["activated", "activated"]);
    expect(await currentSha(root, "rust")).toBe(SHA_A);
    expect(await Bun.file(join(root, "current/shenron")).text()).toBe("bin-a");
    expect(await Bun.file(join(root, "current/share/x.png")).text()).toBe("png");
    expect(await Bun.file(join(root, "current/infra/systemd/shenron.service")).exists()).toBe(true);
    expect(await Bun.file(join(unitDir, "shenron-pull.timer")).text()).toContain("# a");
    expect(Bun.file(join(root, "lanes/rust", SHA_A, "shenron")).size).toBe(5);
    expect(calls).toContainEqual(["restart", "shenron.service"]);
    expect(calls).toContainEqual(["restart", "shenron-bot.service"]);

    const again = await pull({ root, unitDir, store: store(manifest), host: host(true) });
    expect(again.map((r) => r.status)).toEqual(["current", "current"]);
  });

  test("a failed health check restores previous and is not retried", async () => {
    const first = mergeManifest(undefined, SHA_A, {
      rust: await publishLane("rust", SHA_A, rustTree("a")),
    });
    await pull({ root, unitDir, store: store(first), host: host(true) });
    const second = mergeManifest(first, SHA_B, {
      rust: await publishLane("rust", SHA_B, rustTree("b")),
    });
    const results = await pull({ root, unitDir, store: store(second), host: host(false) });
    expect(results[0]).toMatchObject({
      lane: "rust",
      status: "rolled-back",
      sha: SHA_B,
      to: SHA_A,
    });
    expect(await currentSha(root, "rust")).toBe(SHA_A);
    expect(await Bun.file(join(root, "current/shenron")).text()).toBe("bin-a");
    expect(await Bun.file(join(unitDir, "shenron.service")).text()).toContain("# a");
    const retry = await pull({ root, unitDir, store: store(second), host: host(true) });
    expect(retry[0]?.status).toBe("skipped-failed");
  });

  test("a corrupted object aborts before any swap", async () => {
    const manifest = mergeManifest(undefined, SHA_A, {
      rust: await publishLane("rust", SHA_A, rustTree("a")),
    });
    await Bun.write(join(bucket, objectKey(SHA_A, "rust", "shenron")), "tampered");
    await expect(pull({ root, unitDir, store: store(manifest), host: host(true) })).rejects.toThrow(
      /mismatch/,
    );
    expect(await currentSha(root, "rust")).toBeUndefined();
  });

  test("a legacy monolithic current symlink becomes a composite directory", async () => {
    const legacy = join(root, "releases/old");
    await Bun.write(join(legacy, "site/server.js"), "site");
    await Bun.write(join(legacy, "shenron-bot"), "old-bot");
    await mkdir(root, { recursive: true });
    await symlink(legacy, join(root, "current"));
    const manifest = mergeManifest(undefined, SHA_A, {
      rust: await publishLane("rust", SHA_A, rustTree("a")),
    });
    await pull({ root, unitDir, store: store(manifest), host: host(true) });
    // The Next standalone site is retired (the site is the shenron-site Worker): not relinked.
    expect(await lstat(join(root, "current/site")).catch(() => null)).toBeNull();
    expect(await Bun.file(join(root, "current/shenron-bot")).text()).toBe("old-bot");
    expect(basename(await readlink(join(root, "current/shenron")))).toBe("shenron");
  });
});
