// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SITE_SRC = join(import.meta.dir, "..", "src");

function walkTsx(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === "admin" || entry === "node_modules") continue;
      walkTsx(full, out);
    } else if (entry.endsWith(".ts") || entry.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("Anti-slop & learned failure-mode contract (continuous self-improvement)", () => {
  it("forbids hardcoded technical prompt-regurgitation buzzwords in public UI copy", () => {
    const forbidden = [
      "Full Bun + Cloudflare Workers",
      "PostgreSQL + R2 CDN",
      "Codecs Natifs",
      "Shenron Games Framework",
    ];
    const files = [...walkTsx(join(SITE_SRC, "app")), ...walkTsx(join(SITE_SRC, "components"))];
    const hits: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const phrase of forbidden) {
        if (text.includes(phrase)) {
          hits.push(`${file}: contains "${phrase}"`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it("forbids hardcoded tv.dragonballfr.com/assets/ image URLs (must use cdn.dragonballfr.com)", () => {
    const files = walkTsx(join(SITE_SRC, "components"));
    const hits: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      if (text.includes("https://tv.dragonballfr.com/assets/")) {
        hits.push(file);
      }
    }
    expect(hits).toEqual([]);
  });
});
