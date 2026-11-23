// SPDX-License-Identifier: Apache-2.0
/**
 * Boot without external services: in a child `bun` process without
 * `SHENRON_*`, `DATABASE_URL`, `REDIS_URL`, or `EMBED_URL`, core bot modules
 * import cleanly with zero DB/Redis connections opened.
 */
import { describe, expect, it } from "bun:test";
import { resolve } from "node:path";

const BOT_DIR = resolve(import.meta.dir, "..");
const REMOVED = /^(SHENRON_|DATABASE_URL$|REDIS_URL$|EMBED_URL$)/;

function reducedEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && !REMOVED.test(key)) env[key] = value;
  }
  env.NODE_ENV = "test";
  env.DISCORD_TOKEN = "test-token";
  env.GUILD_ID = "1497167233280118896";
  env.OWNER_ID = "11111111111111111";
  env.LOG_LEVEL = "error";
  return env;
}

const SCRIPT = `
import "reflect-metadata";
const modules = [
  "./src/lib/backend-client.ts",
  "./src/lib/rag.ts",
  "./src/lib/llm.ts",
  "./src/lib/semantic-cache.ts",
  "./src/services/TrainingService.ts",
];
for (const m of modules) await import(m);
const { createBackendClient } = await import("./src/lib/backend-client.ts");
const client = createBackendClient();
console.log(JSON.stringify({ imported: modules.length, baseUrl: client.baseUrl }));
process.exit(0);
`;

describe("boot without services", () => {
  it("imports backend-client, rag, llm, semantic-cache, and TrainingService with no service env", async () => {
    const env = reducedEnv();
    for (const key of Object.keys(env)) expect(REMOVED.test(key)).toBe(false);
    const proc = Bun.spawn([process.execPath, "--no-env-file", "-e", SCRIPT], {
      cwd: BOT_DIR,
      env,
      stdout: "pipe",
      stderr: "pipe",
    });
    const timer = setTimeout(() => proc.kill(), 60_000);
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    clearTimeout(timer);
    if (code !== 0) console.error(stderr);
    expect(code).toBe(0);
    const line = stdout.trim().split("\n").at(-1) ?? "";
    expect(JSON.parse(line)).toEqual({ imported: 5, baseUrl: "http://127.0.0.1:3000" });
  }, 90_000);
});
