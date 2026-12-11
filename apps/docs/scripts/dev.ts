// SPDX-License-Identifier: Apache-2.0
import { existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildDocs } from "./mdx-to-jsx";

const DIST_DIR = resolve(import.meta.dir, "..", "dist");

await buildDocs();

const port = Number(process.env.PORT ?? 4321);
const server = Bun.serve({
  port,
  fetch(req) {
    const url = new URL(req.url);
    const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
    const candidates = [join(DIST_DIR, pathname), join(DIST_DIR, pathname, "index.html")];
    for (const filePath of candidates) {
      if (existsSync(filePath) && statSync(filePath).isFile()) {
        const file = Bun.file(filePath);
        if (file.size > 0) return new Response(file);
      }
    }
    return new Response(Bun.file(join(DIST_DIR, "404.html")), { status: 404 });
  },
});

console.log(`[shenron-docs] preview running at http://127.0.0.1:${server.port}`);
