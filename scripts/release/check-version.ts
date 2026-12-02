// SPDX-License-Identifier: Apache-2.0
import { readFile } from "node:fs/promises";

const tag = Bun.argv[2];
if (!tag) throw new Error("Usage: bun scripts/release/check-version.ts vX.Y.Z");

const root = JSON.parse(await readFile("package.json", "utf8")) as { version?: string };
const workspaceVersion = root.version;
if (!workspaceVersion) throw new Error("package.json has no version");

// Same member set as `shenron bump --check`: every app and package manifest carrying a version.
const manifests = await Array.fromAsync(new Bun.Glob("{apps,packages}/*/package.json").scan("."));
const versions = (
  await Promise.all(
    manifests.sort().map(async (path) => {
      const manifest = JSON.parse(await readFile(path, "utf8")) as { version?: string };
      return [path, manifest.version] as const;
    }),
  )
).filter((entry): entry is readonly [string, string] => entry[1] !== undefined);

const expectedTag = `v${workspaceVersion}`;
const mismatches = versions.filter(([, version]) => version !== workspaceVersion);
if (tag !== expectedTag || mismatches.length > 0) {
  const detail = mismatches.map(([path, version]) => `${path}=${version}`).join(", ");
  throw new Error(
    `Release must use ${expectedTag}; package.json=${workspaceVersion}; mismatched manifests: ${detail || "none"}; got ${tag}`,
  );
}

console.log(`Release ${tag}: all product manifests use ${workspaceVersion}`);
