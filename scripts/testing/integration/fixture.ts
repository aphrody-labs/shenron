// SPDX-License-Identifier: Apache-2.0
import { Database } from "bun:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLocalApi } from "@aphrody/shenron-api/host";
import { ShenronVfs, writeWikiRows } from "@aphrody/shenron-db/vfs";

/** Reserve an ephemeral TCP port on loopback. */
export function freePort(): number {
  const probe = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() });
  const port = probe.port!;
  probe.stop(true);
  return port;
}

/** A real synthetic test harness for `@aphrody/shenron-api/host` contract validation. */
export function createFixture(nextPort = 0) {
  const root = mkdtempSync(join(tmpdir(), "shenron-qualification-"));
  const db = new Database(":memory:");
  const vfs = new ShenronVfs(db);
  vfs.setMeta("profile", "public");
  writeWikiRows(db, [
    {
      category: "characters",
      id: 1,
      slug: "son-goku",
      search: "son goku",
      data: { id: 1, name: "Son Goku", slug: "son-goku" },
    },
    {
      category: "characters",
      id: 2,
      slug: "vegeta",
      search: "vegeta",
      data: { id: 2, name: "Vegeta", slug: "vegeta" },
    },
  ]);
  const host = createLocalApi(
    {
      SHENRON_DATA_DIR: root,
      SHENRON_CHAT_STORE: join(root, "conversations.sqlite"),
      SHENRON_WORKSPACE: join(root, "agent"),
      SHENRON_BIN: join(root, "absent"),
      SHENRON_CHAT_TOOLS: "0",
      SHENRON_CHAT_BACKENDS: "local",
    },
    { vfsDatabase: db, betterAuth: null },
  );
  const front = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req, server) {
      const url = new URL(req.url);
      const handled = await host.fetch(req, server as never);
      if (handled) return handled;
      if (url.pathname.startsWith("/api/")) {
        return Response.json(
          { error: "not_found", detail: `No handler for ${url.pathname}` },
          { status: 404 },
        );
      }
      if (nextPort > 0) {
        return fetch(`http://127.0.0.1:${nextPort}${url.pathname}${url.search}`, {
          method: req.method,
          headers: req.headers,
          body: req.method !== "GET" && req.method !== "HEAD" ? req.body : undefined,
        });
      }
      return new Response("Not Found", { status: 404 });
    },
  });
  return {
    host,
    front,
    root,
    url: `http://127.0.0.1:${front.port}`,
    async close() {
      await front.stop(true);
      await host.close();
      rmSync(root, { recursive: true, force: true });
    },
  };
}
