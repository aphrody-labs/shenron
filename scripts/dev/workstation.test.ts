// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { KEEP_IN_MAIN, regenerablePaths, vitalTarArgs } from "./workstation.ts";

/** Path relative to the filesystem root, as tar -C / expects (drive-less on Windows). */
const fromRoot = (path: string) => relative("/", path);

function tree(paths: string[]): string {
  const root = mkdtempSync(join(tmpdir(), "workstation-"));
  for (const path of paths) {
    mkdirSync(join(root, path), { recursive: true });
    writeFileSync(join(root, path, "f"), "x");
  }
  return root;
}

describe("regenerablePaths", () => {
  test("finds fixed roots and nested build directories, never descending into them", () => {
    const root = tree([
      "target/debug",
      "node_modules/a/node_modules/b",
      "apps/site/.next-dev/cache",
      "apps/site/src",
      "packages/ui/node_modules/x",
      "data/home/memory",
    ]);
    expect(
      regenerablePaths(root).map((p) => p.slice(root.length + 1).replaceAll(sep, "/")),
    ).toEqual(["apps/site/.next-dev", "node_modules", "packages/ui/node_modules", "target"]);
  });

  test("keeps the main checkout's node_modules", () => {
    const root = tree(["node_modules/a", "apps/bot/node_modules/b", "dist/x"]);
    expect(
      regenerablePaths(root, KEEP_IN_MAIN).map((p) =>
        p.slice(root.length + 1).replaceAll(sep, "/"),
      ),
    ).toEqual(["dist"]);
  });
});

describe("vitalTarArgs", () => {
  test("archives existing vital paths relative to / and excludes models", () => {
    const root = tree(["data/home/memory", "data/home/models/embed", "apps/bot/data"]);
    const home = tree([".shenron/private/shenron/home"]);
    const args = vitalTarArgs(root, home);
    const members = args.slice(args.indexOf("-C") + 2);
    expect(members).toContain(fromRoot(join(root, "data/home")));
    expect(members).toContain(fromRoot(join(root, "apps/bot/data")));
    expect(members).toContain(fromRoot(join(home, ".shenron/private/shenron")));
    expect(members.some((m) => m.includes("source-acquisition"))).toBe(false);
    expect(args).toContain(`--exclude=${fromRoot(join(root, "data/home/models"))}`);
    expect(args).toContain(`--exclude=${fromRoot(join(home, ".shenron/private/shenron/home"))}`);
  });
});
