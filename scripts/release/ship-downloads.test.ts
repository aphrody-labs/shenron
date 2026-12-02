// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { publish } from "./publish-downloads";
import { type ReleaseStore, shipToStore, sumsNames, uploadOrder } from "./ship-downloads";

function fakeStore(initial: string[]) {
  const keys = new Set(initial);
  const writes: string[] = [];
  const store: ReleaseStore = {
    async write(key, data) {
      writes.push(key);
      keys.add(key);
      return data.size;
    },
    async list({ prefix = "" } = {}) {
      return { contents: [...keys].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) };
    },
    async delete(key) {
      keys.delete(key);
    },
  };
  return { store, keys, writes };
}

test("uploadOrder puts SHA256SUMS then latest.json last", () => {
  expect(uploadOrder(["latest.json", "b", "SHA256SUMS", "a.sig", "a"])).toEqual([
    "a",
    "a.sig",
    "b",
    "SHA256SUMS",
    "latest.json",
  ]);
});

test("sumsNames reads sha256sum lines only", () => {
  expect([...sumsNames(`${"a".repeat(64)}  shenron-linux\nnoise\n`)]).toEqual(["shenron-linux"]);
});

test("ships a staged release to R2 and prunes the previous one", async () => {
  const input = await mkdtemp(join(tmpdir(), "ship-in-"));
  const stage = await mkdtemp(join(tmpdir(), "ship-stage-"));
  await writeFile(join(input, "shenron-linux-x64"), "bin");
  await writeFile(join(input, "shenron-linux-x64.sig"), "sig");
  await publish(stage, "1.2.3", [input]);
  const { store, keys, writes } = fakeStore([
    "releases/shenron-linux-x64-old",
    "releases/shenron-linux-x64-old.sig",
    "releases/nested/keep",
  ]);
  const result = await shipToStore(stage, store);
  expect(writes.at(-1)).toBe("releases/latest.json");
  expect(writes.at(-2)).toBe("releases/SHA256SUMS");
  expect(result.deleted.toSorted()).toEqual([
    "releases/shenron-linux-x64-old",
    "releases/shenron-linux-x64-old.sig",
  ]);
  expect(keys.has("releases/shenron-linux-x64.sig")).toBe(true);
  expect(keys.has("releases/nested/keep")).toBe(true);
});

test("dry run plans uploads without a store", async () => {
  const input = await mkdtemp(join(tmpdir(), "ship-in-"));
  const stage = await mkdtemp(join(tmpdir(), "ship-stage-"));
  await writeFile(join(input, "shenron-bot-linux-x64"), "bot");
  await publish(stage, "1.2.3", [input]);
  const result = await shipToStore(stage, undefined);
  expect(result.uploaded.at(-1)).toBe("releases/latest.json");
  expect(result.deleted).toEqual([]);
});
