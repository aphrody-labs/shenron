// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";

import {
  checkNoEscapingImports,
  checkPackageRuntimes,
  listExportEntries,
} from "@aphrody/shenron-config/guards";

const pkgDir = Bun.fileURLToPath(new URL("..", import.meta.url));
// Every primitive of the kit (`src/components/*.tsx`) is reachable through the `./*` export.
const WRAPPERS = readdirSync(new URL("../src/components", import.meta.url))
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => file.slice(0, -".tsx".length));

describe("@aphrody/shenron-ui portability", () => {
  test("every wrapper is exported with the react class", () => {
    const entries = listExportEntries(pkgDir).filter((e) => e.key === "./*");
    expect(entries.map((e) => e.subpath.slice(2)).toSorted()).toEqual([...WRAPPERS].toSorted());
    for (const e of entries) expect(e.runtime).toBe("react");
  });

  test(
    "runtime classes hold (no next/, no server modules)",
    async () => {
      expect(await checkPackageRuntimes(pkgDir)).toEqual([]);
    },
    process.platform === "win32" ? 120_000 : 5000,
  );

  test(
    "no @/ alias and no escaping relative imports",
    async () => {
      expect(await checkNoEscapingImports(pkgDir)).toEqual([]);
    },
    process.platform === "win32" ? 120_000 : 5000,
  );
});
