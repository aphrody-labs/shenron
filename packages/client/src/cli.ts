#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Cross-platform Shenron CLI (Windows PowerShell / CMD, macOS, Linux — zero `curl` needed).
 *
 * Usage:
 *   bunx @aphrody-labs/shenron-client health
 *   bunx @aphrody-labs/shenron-client context character son-goku
 *   bunx @aphrody-labs/shenron-client context --src https://cdn.dragonballfr.com/assets/wiki/...
 *   bunx @aphrody-labs/shenron-client compose character son-goku --layout sheet --embed --out goku.svg
 *   bunx @aphrody-labs/shenron-client svg dragon-ball --stars 4 --out db4.svg
 *   bunx @aphrody-labs/shenron-client crop --chapter 1 --page 1 --x 0 --y 0 --w 0.5 --h 0.5 --out panel.svg
 *   bunx @aphrody-labs/shenron-client search "kamehameha"
 *   bunx @aphrody-labs/shenron-client canon "Dragon Ball GT"
 */
import { createShenronClient } from "./index";

function parseFlags(args: string[]): {
  positional: string[];
  flags: Record<string, string | boolean>;
} {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = args[i + 1];
        if (next !== undefined && !next.startsWith("--")) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function strFlag(flags: Record<string, string | boolean>, key: string): string | undefined {
  const v = flags[key];
  return typeof v === "string" ? v : undefined;
}

function numFlag(flags: Record<string, string | boolean>, key: string): number | undefined {
  const v = strFlag(flags, key);
  if (v === undefined) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function printHelp(): void {
  console.log(`shenron-client — Cross-platform Dragon Ball API & Asset CLI (Windows/macOS/Linux, no curl required)

Commands:
  health                                         Check live dragonballfr.com & api.dragonballfr.com health
  context <type> <slug|id> [--src URL] [--q Q]   Resolve entity data + all linked image/video/svg/audio assets
  compose <type> <slug|id> [options]             Render a composed context card/poster/sheet SVG
    --theme nuit|jour   --layout card|poster|sheet   --svg dragon-ball   --stars 4
    --embed             Inline primary image as base64 data URI for offline SVG viewing
    --out <file.svg>    Save rendered SVG directly to disk
  svg <asset> [--stars 4] [--size 512] [--variant illustration|icon|monochrome] [--out file.svg]
  icons [iconId] [--size 64] [--variant outline|duotone|ink] [--stroke 1.75] [--color hex] [--accent hex] [--out file.svg]
  gallery [query] [--kind all|image|video|svg|community] [--entity ...] [--series ...] [--linked all|linked|orphan] [--bucket ...] [--sort ...] [--page 1] [--limit 60]
  catalog                                        Inspect the public 25-table Dragon Ball DB catalog
  protocols                                      Inspect live api.dragonballfr.com transport & downloader capabilities
  probe <url>                                    Probe a remote asset URL via /api/v1/assets/probe
  crop [--chapter N --page N | --src URL] [--x 0 --y 0 --w 1 --h 1] [--out panel.svg]
  search <query>                                 Search the Dragon Ball encyclopaedia
  canon <subject>                                Query the Shenron canon engine

Global flags:
  --base-url <url>      Override site origin (default: https://dragonballfr.com)
  --api-url <url>       Override API origin (default: https://api.dragonballfr.com)`);
}

async function writeOrPrintBinary(data: ArrayBuffer, outPath?: string): Promise<void> {
  if (outPath) {
    await Bun.write(outPath, new Uint8Array(data));
    console.log(`Saved ${data.byteLength} bytes -> ${outPath}`);
  } else {
    process.stdout.write(new TextDecoder().decode(data));
  }
}

export async function runCli(argv: string[]): Promise<number> {
  const { positional, flags } = parseFlags(argv);
  const cmd = positional[0];
  if (!cmd || cmd === "help" || flags.help || flags.h) {
    printHelp();
    return 0;
  }

  const client = createShenronClient({
    baseUrl: strFlag(flags, "base-url"),
    apiBaseUrl: strFlag(flags, "api-url"),
  });

  if (cmd === "health") {
    const res = await client.health();
    console.log(JSON.stringify(res, null, 2));
    return res.ok ? 0 : 1;
  }

  if (cmd === "search") {
    const q = positional.slice(1).join(" ").trim();
    if (!q) {
      console.error("Usage: shenron-client search <query>");
      return 1;
    }
    const res = await client.search(q);
    console.log(JSON.stringify(res.ok ? res.value : res, null, 2));
    return res.ok ? 0 : 1;
  }

  if (cmd === "canon") {
    const q = positional.slice(1).join(" ").trim();
    if (!q) {
      console.error("Usage: shenron-client canon <subject>");
      return 1;
    }
    const res = await client.canon.check(q);
    console.log(JSON.stringify(res.ok ? res.value : res, null, 2));
    return res.ok ? 0 : 1;
  }

  if (cmd === "context") {
    const type = positional[1] as
      | "character"
      | "episode"
      | "manga"
      | "databook"
      | "movie"
      | "saga"
      | "soundtrack"
      | "item"
      | "dragon"
      | "image"
      | undefined;
    const ref = positional[2];
    const res = await client.assets.context({
      type,
      slug: ref && !/^\d+$/.test(ref) ? ref : undefined,
      id: ref && /^\d+$/.test(ref) ? ref : undefined,
      src: strFlag(flags, "src"),
      q: strFlag(flags, "q"),
      chapter: numFlag(flags, "chapter"),
      page: numFlag(flags, "page"),
    });
    console.log(JSON.stringify(res.ok ? res.value : res, null, 2));
    return res.ok ? 0 : 1;
  }

  if (cmd === "compose") {
    const type = positional[1] as
      | "character"
      | "episode"
      | "manga"
      | "databook"
      | "movie"
      | "saga"
      | "soundtrack"
      | "item"
      | "dragon"
      | "image"
      | undefined;
    const ref = positional[2];
    const query = {
      type,
      slug: ref && !/^\d+$/.test(ref) ? ref : undefined,
      id: ref && /^\d+$/.test(ref) ? ref : undefined,
      src: strFlag(flags, "src"),
      q: strFlag(flags, "q"),
      chapter: numFlag(flags, "chapter"),
      page: numFlag(flags, "page"),
      title: strFlag(flags, "title"),
      subtitle: strFlag(flags, "subtitle"),
      description: strFlag(flags, "description"),
      image: strFlag(flags, "image"),
      video: strFlag(flags, "video"),
      audio: strFlag(flags, "audio"),
      svg: strFlag(flags, "svg"),
      stars: numFlag(flags, "stars"),
      theme: (strFlag(flags, "theme") === "jour" ? "jour" : "nuit") as "nuit" | "jour",
      layout: (strFlag(flags, "layout") === "poster" || strFlag(flags, "layout") === "sheet"
        ? strFlag(flags, "layout")
        : "card") as "card" | "poster" | "sheet",
      embed: flags.embed === true || flags.embed === "1" || flags.embed === "true" ? 1 : undefined,
    } as const;

    const res = await client.assets.compose(query);
    if (!res.ok) {
      console.error(JSON.stringify(res, null, 2));
      return 1;
    }
    await writeOrPrintBinary(res.value, strFlag(flags, "out"));
    return 0;
  }

  if (cmd === "svg") {
    const asset = positional[1] || "dragon-ball";
    const res = await client.assets.toriyamaSvg(asset, {
      stars: numFlag(flags, "stars"),
      size: numFlag(flags, "size"),
      variant: strFlag(flags, "variant"),
      name: strFlag(flags, "name"),
      stroke: numFlag(flags, "stroke"),
      color: strFlag(flags, "color"),
      accent: strFlag(flags, "accent"),
    });
    if (!res.ok) {
      console.error(JSON.stringify(res, null, 2));
      return 1;
    }
    await writeOrPrintBinary(res.value, strFlag(flags, "out"));
    return 0;
  }

  if (cmd === "icons") {
    const iconId = positional[1];
    if (!iconId) {
      const res = await client.toriyamaIcons();
      console.log(JSON.stringify(res.ok ? res.value : res, null, 2));
      return res.ok ? 0 : 1;
    }
    const variantRaw = strFlag(flags, "variant");
    const variant =
      variantRaw === "duotone" || variantRaw === "ink" || variantRaw === "outline"
        ? variantRaw
        : undefined;
    const res = await client.toriyamaIconSvg(iconId, {
      size: numFlag(flags, "size"),
      variant,
      stroke: numFlag(flags, "stroke"),
      color: strFlag(flags, "color"),
      accent: strFlag(flags, "accent"),
    });
    if (!res.ok) {
      console.error(JSON.stringify(res, null, 2));
      return 1;
    }
    await writeOrPrintBinary(res.value, strFlag(flags, "out"));
    return 0;
  }

  if (cmd === "gallery") {
    const q = positional.slice(1).join(" ").trim() || strFlag(flags, "q");
    const res = await client.gallery.search({
      q,
      kind: strFlag(flags, "kind") as "all" | "image" | "video" | "svg" | "community" | undefined,
      entity: strFlag(flags, "entity"),
      series: strFlag(flags, "series"),
      linked: strFlag(flags, "linked") as "all" | "linked" | "orphan" | undefined,
      bucket: strFlag(flags, "bucket"),
      sort: strFlag(flags, "sort") as
        | "relevance"
        | "newest"
        | "oldest"
        | "title_asc"
        | "title_desc"
        | "series"
        | "entity"
        | undefined,
      page: numFlag(flags, "page"),
      limit: numFlag(flags, "limit"),
    });
    console.log(JSON.stringify(res.ok ? res.value : res, null, 2));
    return res.ok ? 0 : 1;
  }

  if (cmd === "catalog") {
    const res = await client.dbCatalog();
    console.log(JSON.stringify(res.ok ? res.value : res, null, 2));
    return res.ok ? 0 : 1;
  }

  if (cmd === "protocols") {
    const res = await client.protocols();
    console.log(JSON.stringify(res.ok ? res.value : res, null, 2));
    return res.ok ? 0 : 1;
  }

  if (cmd === "probe") {
    const targetUrl = positional[1];
    if (!targetUrl) {
      console.error("Usage: shenron-client probe <url>");
      return 1;
    }
    const res = await client.probeAsset(targetUrl);
    console.log(JSON.stringify(res.ok ? res.value : res, null, 2));
    return res.ok ? 0 : 1;
  }

  if (cmd === "crop") {
    const url = client.assets.cropUrl({
      chapter: numFlag(flags, "chapter"),
      page: numFlag(flags, "page"),
      src: strFlag(flags, "src"),
      x: numFlag(flags, "x") ?? 0,
      y: numFlag(flags, "y") ?? 0,
      w: numFlag(flags, "w") ?? 1,
      h: numFlag(flags, "h") ?? 1,
      width: numFlag(flags, "width"),
      height: numFlag(flags, "height"),
    });
    const res = await fetch(url);
    if (!res.ok) {
      console.error(`HTTP ${res.status}: ${await res.text()}`);
      return 1;
    }
    await writeOrPrintBinary(await res.arrayBuffer(), strFlag(flags, "out"));
    return 0;
  }

  console.error(`Unknown command: ${cmd}`);
  printHelp();
  return 1;
}

if (import.meta.main) {
  process.exit(await runCli(process.argv.slice(2)));
}
