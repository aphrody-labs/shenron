#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Shenron System 1 Decision CLI (Bun FFI <-> Rust `shenron-jev` <-> Python PyO3/ctypes).
 *
 * Usage:
 *   bun scripts/ops/shenron-system1.ts status
 *   bun scripts/ops/shenron-system1.ts crawl --url https://... --title "..." --excerpt "..."
 *   bun scripts/ops/shenron-system1.ts index --url https://... --title "..." --excerpt "..."
 *   bun scripts/ops/shenron-system1.ts canon --question "..." --excerpt "..." --url https://... --kind manga [--continuity original_manga]
 *   bun scripts/ops/shenron-system1.ts wiki --slug goku --title "Son Goku" --draft "..." [--citation-title "..." --citation-url https://...]
 *   bun scripts/ops/shenron-system1.ts manga --series DB --volume 1 --page 1 --ocr "孫悟空..." [--fr "Son Goku..."]
 *   bun scripts/ops/shenron-system1.ts databook --book "Daizenshuu 7" --page 42 --scan "孫悟空..." --claim "..." [--scan-proof] [--frozen]
 */
import {
  createSystem1DecisionEngine,
  getSystem1Status,
} from "../../packages/pipeline/src/ai/system1-decisions";
import type {
  CanonContinuity,
  CanonSourceKind,
} from "../../packages/pipeline/src/ai/canon-judgment";

function parseCli(argv: string[]) {
  const command = argv[0] && !argv[0].startsWith("--") ? argv[0] : "status";
  const rest = command === argv[0] ? argv.slice(1) : argv;
  const values = new Map<string, string>();
  const flags = new Set<string>();
  for (let i = 0; i < rest.length; i++) {
    const tok = rest[i]!;
    if (!tok.startsWith("--")) continue;
    const key = tok.slice(2);
    const next = rest[i + 1];
    if (next === undefined || next.startsWith("--")) flags.add(key);
    else {
      values.set(key, next);
      i++;
    }
  }
  return {
    command,
    get: (k: string, fb = "") => values.get(k) ?? fb,
    has: (k: string) => flags.has(k),
  };
}

if (import.meta.main) {
  const cli = parseCli(process.argv.slice(2));
  const engine = createSystem1DecisionEngine({ env: process.env });

  if (cli.command === "status") {
    console.log(JSON.stringify(await getSystem1Status({ env: process.env }), null, 2));
    process.exit(0);
  }

  if (cli.command === "crawl") {
    const out = await engine.decideCrawl({
      url: cli.get("url", "https://dragon-ball-official.com/"),
      title: cli.get("title"),
      excerpt: cli.get("excerpt"),
      lang: cli.get("lang") || undefined,
      country: cli.get("country") || undefined,
    });
    console.log(JSON.stringify(out, null, 2));
  } else if (cli.command === "index") {
    const out = await engine.decideIndex({
      url: cli.get("url", "https://dragon-ball-official.com/"),
      title: cli.get("title"),
      excerpt: cli.get("excerpt"),
      category: cli.get("category") || undefined,
    });
    console.log(JSON.stringify(out, null, 2));
  } else if (cli.command === "canon") {
    const out = await engine.decideCanon({
      question: cli.get("question"),
      continuity: cli.get("continuity", "unspecified") as CanonContinuity,
      evidence: [
        {
          id: "cli-1",
          publicExcerpt: cli.get("excerpt"),
          url: cli.get("url", "https://dragonballfr.com/wiki/canon"),
          sourceKind: cli.get("kind", "manga") as CanonSourceKind,
          visibility: "public",
          providerUseAllowed: true,
        },
      ],
    });
    console.log(JSON.stringify(out, null, 2));
  } else if (cli.command === "wiki") {
    const citations = cli.get("citation-url")
      ? [
          {
            title: cli.get("citation-title", "Primary source"),
            url: cli.get("citation-url"),
            kind: cli.get("citation-kind", "manga"),
          },
        ]
      : [];
    const out = await engine.decideWikiDraft({
      slug: cli.get("slug", "draft"),
      title: cli.get("title", "Draft"),
      draftMarkdown: cli.get("draft"),
      sourceCitations: citations,
    });
    console.log(JSON.stringify(out, null, 2));
  } else if (cli.command === "manga") {
    const out = await engine.decideMangaEditorial({
      series: cli.get("series", "DB"),
      volume: cli.get("volume", "1"),
      page: Number(cli.get("page", "1")) || 1,
      ocrJapanese: cli.get("ocr"),
      frenchTranslation: cli.get("fr") || undefined,
      editionHint: cli.get("edition") || undefined,
    });
    console.log(JSON.stringify(out, null, 2));
  } else if (cli.command === "databook") {
    const out = await engine.decideDatabookEditorial({
      databookTitle: cli.get("book", "Daizenshuu 7"),
      page: Number(cli.get("page", "1")) || 1,
      japaneseScanText: cli.get("scan"),
      proposedClaimFr: cli.get("claim"),
      hasScanProof: cli.has("scan-proof"),
      editorialFrozen: cli.has("frozen"),
    });
    console.log(JSON.stringify(out, null, 2));
  } else {
    console.error(`Unknown system1 command: ${cli.command}`);
    process.exit(2);
  }
}
