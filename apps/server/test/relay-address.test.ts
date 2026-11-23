// SPDX-License-Identifier: Apache-2.0
// The front server forwards the socket peer as the client address (never a caller header),
// serves WebAssembly from public/ as application/wasm, and scopes desktop admin IPs to loopback.
import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadEnvironment } from "../src/config";
import { serveFront } from "../src/front";
import { testPaths } from "./support";

const dir = mkdtempSync(join(tmpdir(), "shenron-relay-"));
mkdirSync(join(dir, "public", "wasm"), { recursive: true });
writeFileSync(join(dir, "public", "x.txt"), "x");
writeFileSync(join(dir, "public", "wasm", "koharu_canvas_bg.wasm"), "\0asm");

const front = serveFront({
  hostname: "127.0.0.1",
  port: 0,
  layout: { publicDir: join(dir, "public") },
  local: async () => null,
  host: null,
  ssr: async (request) =>
    Response.json({
      realIp: request.headers.get("x-real-ip"),
      forwardedFor: request.headers.get("x-forwarded-for"),
    }),
  ready: () => true,
});
afterAll(() => {
  void front.stop(true);
  rmSync(dir, { recursive: true, force: true });
});

test("a caller-supplied address never reaches SSR; the socket peer does", async () => {
  const response = await fetch(`http://127.0.0.1:${front.port}/page`, {
    headers: { "x-real-ip": "203.0.113.9", "x-forwarded-for": "203.0.113.9" },
  });
  expect(await response.json()).toEqual({ realIp: "127.0.0.1", forwardedFor: null });
});

test("only the desktop profile lists the loopback as an administration address", () => {
  const paths = testPaths(dir);
  const desktop: NodeJS.ProcessEnv = { SHENRON_PROFILE: "desktop" };
  loadEnvironment(paths, desktop);
  expect(desktop.SHENRON_ADMIN_IPS).toBe("127.0.0.1,::1");
  const pub: NodeJS.ProcessEnv = { SHENRON_PROFILE: "public" };
  loadEnvironment(paths, pub);
  expect(pub.SHENRON_ADMIN_IPS).toBeUndefined();
});

test("WebAssembly in public/ is served locally as application/wasm", async () => {
  const response = await fetch(`http://127.0.0.1:${front.port}/wasm/koharu_canvas_bg.wasm`);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/wasm");
});
