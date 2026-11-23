// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  BUILD_META_SPECIFIER,
  createBuildMeta,
  forbiddenImportReason,
  renderBuildMetaModule,
  SHENRON_AOT_PLUGIN_NAME,
  shenronAotPlugin,
  type ShenronBuildTarget,
} from "./shenron-aot-plugin";
import { createServerAotPlugin, createServerBuildConfig } from "../server";
import { createBotAotPlugin, createBotBuildConfig } from "../bot";

async function bundleSnippet(
  code: string,
  target: ShenronBuildTarget,
  options: {
    version?: string;
    sha?: string;
    mode?: "aot" | "bytecode" | "bundle";
    builtAt?: string;
  } = {},
) {
  const dir = mkdtempSync(join(tmpdir(), "shenron-aot-plugin-"));
  try {
    const entry = join(dir, "entry.ts");
    writeFileSync(entry, code);
    return await Bun.build({
      entrypoints: [entry],
      target: "bun",
      throw: false,
      plugins: [
        shenronAotPlugin({
          target,
          version: options.version ?? "1.4.5",
          sha: options.sha ?? "abcdef12",
          mode: options.mode ?? "bytecode",
          builtAt: options.builtAt ?? "2026-11-23T00:00:00.000Z",
        }),
      ],
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("forbiddenImportReason", () => {
  test("blocks retired next, @next/*, postgres and ioredis across every target", () => {
    const retired = [
      "next",
      "next/server",
      "next/navigation",
      "@next/env",
      "@next/third-parties",
      "@next/third-parties/google",
      "postgres",
      "postgres/cjs",
      "ioredis",
      "ioredis/built/utils",
    ];
    for (const target of ["server", "bot", "site"] as const) {
      for (const specifier of retired) {
        const reason = forbiddenImportReason(specifier, target);
        expect(reason).not.toBeNull();
        expect(reason).toContain(SHENRON_AOT_PLUGIN_NAME);
        expect(reason).toContain(specifier);
      }
    }
  });

  test("blocks @aphrody/shenron-db and drizzle-orm in bot and site targets only", () => {
    const dbImports = [
      "@aphrody/shenron-db",
      "@aphrody/shenron-db/sql",
      "drizzle-orm",
      "drizzle-orm/pg-core",
    ];
    for (const specifier of dbImports) {
      expect(forbiddenImportReason(specifier, "server")).toBeNull();
      expect(forbiddenImportReason(specifier, "bot")).toContain("forbidden database import");
      expect(forbiddenImportReason(specifier, "site")).toContain("forbidden database import");
    }
  });

  test("does not false-positive on similarly named packages", () => {
    for (const target of ["server", "bot", "site"] as const) {
      expect(forbiddenImportReason("nextjs-unrelated", target)).toBeNull();
      expect(forbiddenImportReason("postgresql-parser", target)).toBeNull();
      expect(forbiddenImportReason("ioredis-mock", target)).toBeNull();
      expect(forbiddenImportReason("drizzle-zod", target)).toBeNull();
      expect(forbiddenImportReason("@aphrody/shenron-config", target)).toBeNull();
    }
  });
});

describe("shenron:build-meta virtual module", () => {
  test("createBuildMeta resolves explicit options and env fallbacks", () => {
    const explicit = createBuildMeta({
      target: "server",
      mode: "aot",
      version: "1.4.5",
      sha: "deadbeef",
      builtAt: "2026-11-23T01:00:00.000Z",
    });
    expect(explicit).toEqual({
      version: "1.4.5",
      sha: "deadbeef",
      mode: "aot",
      target: "server",
      builtAt: "2026-11-23T01:00:00.000Z",
    });

    const fromEnv = createBuildMeta(
      { target: "bot", builtAt: "2026-11-23T01:00:00.000Z" },
      { SHENRON_VERSION: "1.4.5", SHENRON_RELEASE: "cafebabe" },
    );
    expect(fromEnv).toEqual({
      version: "1.4.5",
      sha: "cafebabe",
      mode: "bytecode",
      target: "bot",
      builtAt: "2026-11-23T01:00:00.000Z",
    });
  });

  test("renderBuildMetaModule emits pure JS with zero runtime fs reads", () => {
    const source = renderBuildMetaModule(
      createBuildMeta({
        target: "site",
        mode: "bundle",
        version: "1.4.5",
        sha: "01234567",
        builtAt: "2026-11-23T01:00:00.000Z",
      }),
    );
    expect(source).not.toContain("node:fs");
    expect(source).not.toContain("readFile");
    expect(source).not.toContain("Bun.file");
    expect(source).toContain('export const version = "1.4.5";');
    expect(source).toContain('export const target = "site";');
  });

  test("Bun.build bundles shenron:build-meta cleanly with named and default exports", async () => {
    const result = await bundleSnippet(
      `import meta, { version, sha, mode, target, builtAt, buildMeta } from "${BUILD_META_SPECIFIER}";
       export const out = { meta, version, sha, mode, target, builtAt, same: meta === buildMeta };`,
      "server",
      {
        version: "1.4.5",
        sha: "1234abcd",
        mode: "aot",
        builtAt: "2026-11-23T02:00:00.000Z",
      },
    );
    expect(result.success).toBe(true);
    expect(result.outputs).toHaveLength(1);
    const bundled = await result.outputs[0]!.text();
    expect(bundled).toContain("1.4.5");
    expect(bundled).toContain("1234abcd");
    expect(bundled).toContain("2026-11-23T02:00:00.000Z");
    expect(bundled).not.toContain("node:fs");

    const dir = mkdtempSync(join(tmpdir(), "shenron-meta-exec-"));
    try {
      const modPath = join(dir, "bundle.mjs");
      writeFileSync(modPath, bundled);
      const loaded = await import(modPath);
      expect(loaded.out).toEqual({
        meta: {
          version: "1.4.5",
          sha: "1234abcd",
          mode: "aot",
          target: "server",
          builtAt: "2026-11-23T02:00:00.000Z",
        },
        version: "1.4.5",
        sha: "1234abcd",
        mode: "aot",
        target: "server",
        builtAt: "2026-11-23T02:00:00.000Z",
        same: true,
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("shenronAotPlugin Bun.build boundary guards", () => {
  test("fails Bun.build immediately on retired next, @next/*, postgres and ioredis imports", async () => {
    for (const specifier of ["next/server", "@next/env", "postgres", "ioredis"]) {
      const result = await bundleSnippet(`import x from "${specifier}"; console.log(x);`, "server");
      expect(result.success).toBe(false);
      const messages = result.logs.map((l) => l.message).join("\n");
      expect(messages).toContain(SHENRON_AOT_PLUGIN_NAME);
      expect(messages).toContain(specifier);
    }
  });

  test("fails Bun.build immediately when bot or site imports @aphrody/shenron-db or drizzle-orm", async () => {
    for (const target of ["bot", "site"] as const) {
      for (const specifier of ["@aphrody/shenron-db", "@aphrody/shenron-db/sql", "drizzle-orm"]) {
        const result = await bundleSnippet(`import x from "${specifier}"; console.log(x);`, target);
        expect(result.success).toBe(false);
        const messages = result.logs.map((l) => l.message).join("\n");
        expect(messages).toContain("forbidden database import");
        expect(messages).toContain(specifier);
      }
    }
  });

  test("allows server target to import drizzle-orm without triggering the boundary guard", async () => {
    const dir = mkdtempSync(join(tmpdir(), "shenron-server-db-ok-"));
    try {
      const entry = join(dir, "entry.ts");
      writeFileSync(entry, `import { sql } from "drizzle-orm"; export { sql };`);
      const result = await Bun.build({
        entrypoints: [entry],
        target: "bun",
        external: ["drizzle-orm"],
        throw: false,
        plugins: [shenronAotPlugin({ target: "server" })],
      });
      expect(result.success).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("server and bot build config wiring", () => {
  test("createServerBuildConfig wires shenron-aot-plugin for bytecode and bundle modes", () => {
    expect(createServerAotPlugin({ mode: "aot" }).name).toBe(SHENRON_AOT_PLUGIN_NAME);
    const cfg = createServerBuildConfig({
      entrypoint: "apps/server/.build/entry.ts",
      outfile: "dist/server/linux-x64/shenron-server",
      target: "linux-x64",
      mode: "bytecode",
      version: "1.4.5",
      sha: "deadbeef",
      bytecodeOrder: ["/tmp/server.order"],
    });
    expect(cfg.bytecode).toBe(true);
    expect(cfg.format).toBe("esm");
    expect(cfg.plugins?.map((p) => p.name)).toEqual([SHENRON_AOT_PLUGIN_NAME]);
    expect(cfg.compile).toEqual({
      target: "bun-linux-x64",
      outfile: "dist/server/linux-x64/shenron-server",
      bytecodeOrder: ["/tmp/server.order"],
    });
  });

  test("createBotBuildConfig wires shenron-aot-plugin and canvas externals", () => {
    expect(createBotAotPlugin({ mode: "aot" }).name).toBe(SHENRON_AOT_PLUGIN_NAME);
    const cfg = createBotBuildConfig({
      entrypoints: ["apps/bot/src/entry-standalone.ts"],
      root: "apps/bot",
      outfile: "dist/bot/windows-x64/shenron-bot.exe",
      target: "windows-x64",
      mode: "bytecode",
      version: "1.4.5",
      sha: "cafebabe",
    });
    expect(cfg.bytecode).toBe(true);
    expect(cfg.format).toBe("esm");
    expect(cfg.external).toEqual(["@napi-rs/canvas-win32-x64-msvc"]);
    expect(cfg.plugins?.map((p) => p.name)).toEqual([SHENRON_AOT_PLUGIN_NAME]);
    expect(cfg.compile).toEqual({
      target: "bun-windows-x64",
      outfile: "dist/bot/windows-x64/shenron-bot.exe",
    });
  });
});
