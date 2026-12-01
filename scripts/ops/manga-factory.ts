#!/usr/bin/env bun
// SPDX-License-Identifier: Apache-2.0
/**
 * Unified Automatic Manga Factory (Shenron + Koharu/Kaku + manga-downloader).
 *
 * Replaces legacy custom site scrapers with the in-tree `manga-downloader`
 * submodule (`aphrody-labs/manga-downloader`, 590+ sites), hashes acquired
 * pages into a canonical Shenron manifest (`schemaVersion: 1`), and hands each
 * plate to Koharu (`shenron manga pipeline`) for detection, OCR, translation,
 * inpainting, and PSD/PNG export.
 *
 * Usage:
 *   bun scripts/ops/manga-factory.ts status [--json]
 *   bun scripts/ops/manga-factory.ts build
 *   bun scripts/ops/manga-factory.ts list <url> [--language fr] [--scanlator <group>] [--json]
 *   bun scripts/ops/manga-factory.ts acquire <url> [chapters] --out <dir> [--language fr] [--format raw] [--dry-run] [--json]
 *   bun scripts/ops/manga-factory.ts index --input <dir> --series DBS --unit ch --unit-number 101 [--out manifest.json] [--json]
 *   bun scripts/ops/manga-factory.ts run <url> [chapters] --series DBS [--unit ch] [--unit-number 101] [--language ja] [--to fr] [--out <dir>] [--skip-koharu] [--dry-run] [--json]
 */

import { existsSync } from "node:fs";
import { mkdir, readdir, stat } from "node:fs/promises";
import { basename, extname, join, relative, resolve } from "node:path";

export type MangaSeriesCode = "DB" | "DBS";
export type MangaUnitKind = "vol" | "t" | "ch";
export type DownloadFormat = "raw" | "cbz" | "cbr" | "epub" | "pdf";

export interface MangaManifestEntry {
  id: string;
  sourceSha256: string;
  imageSha256: string;
  image: string;
}

export interface MangaFactoryManifest {
  schemaVersion: 1;
  generator: "shenron-manga-factory/v1";
  series: MangaSeriesCode;
  unit: MangaUnitKind;
  unitNumber: number;
  createdAt: string;
  entries: MangaManifestEntry[];
}

export interface DownloadOptions {
  url: string;
  chapters: string;
  outDir: string;
  format?: DownloadFormat;
  language?: string;
  scanlator?: string;
  skipPages?: string;
  volumes?: string;
  skipExisting?: boolean;
}

export interface ListOptions {
  url: string;
  language?: string;
  scanlator?: string;
}

export interface KoharuPipelineOptions {
  shenronBin: string;
  imagePath: string;
  outputPath: string;
  targetLanguage: string;
  pageId: string;
  sourceSha256: string;
  imageSha256: string;
  device?: "cpu" | "gpu";
}

export interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export interface FactoryStatus {
  schema: "shenron.manga-factory.status/v1";
  repoRoot: string;
  submoduleDir: string;
  submodulePresent: boolean;
  submoduleCommit: string | null;
  mangaDownloaderBin: string;
  mangaDownloaderReady: boolean;
  goAvailable: boolean;
  shenronBin: string;
  shenronAvailable: boolean;
  koharuCratesPresent: boolean;
}

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".avif"]);
const MANGA_PAGE_ID_RE = /^(DB|DBS):(?:vol|t|ch)[0-9]+:[1-9][0-9]*$/;

export const REPO_ROOT = resolve(import.meta.dir, "..", "..");
export const SUBMODULE_DIR = join(REPO_ROOT, "manga-downloader");
export const DEFAULT_BINARY_PATH = join(
  REPO_ROOT,
  ".cache",
  "bin",
  process.platform === "win32" ? "manga-downloader.exe" : "manga-downloader",
);

export function resolveMangaDownloaderBin(
  env: Record<string, string | undefined> = process.env,
): string {
  const configured = env.MANGA_DOWNLOADER_BIN?.trim();
  if (configured) return resolve(configured);
  if (existsSync(DEFAULT_BINARY_PATH)) return DEFAULT_BINARY_PATH;
  return Bun.which("manga-downloader") ?? DEFAULT_BINARY_PATH;
}

export function resolveShenronBin(env: Record<string, string | undefined> = process.env): string {
  const configured = env.SHENRON_BIN?.trim();
  if (configured) return configured;
  return Bun.which("shenron") ?? "shenron";
}

export function buildMangaPageId(
  series: MangaSeriesCode,
  unit: MangaUnitKind,
  unitNumber: number,
  pageNumber: number,
): string {
  if (!Number.isSafeInteger(unitNumber) || unitNumber < 0) {
    throw new RangeError(`unitNumber must be a non-negative integer, got ${unitNumber}`);
  }
  if (!Number.isSafeInteger(pageNumber) || pageNumber < 1) {
    throw new RangeError(`pageNumber must be a positive integer, got ${pageNumber}`);
  }
  const id = `${series}:${unit}${unitNumber}:${pageNumber}`;
  if (!MANGA_PAGE_ID_RE.test(id)) {
    throw new Error(`Invalid canonical Shenron manga page ID: ${id}`);
  }
  return id;
}

export function buildListArgs(opts: ListOptions): string[] {
  const url = opts.url.trim();
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    throw new Error(`Invalid manga source URL: ${opts.url}`);
  }
  const args = ["list", "--json"];
  if (opts.language) args.push("--language", opts.language);
  if (opts.scanlator) args.push("--scanlator", opts.scanlator);
  args.push(url);
  return args;
}

export function buildDownloadArgs(opts: DownloadOptions): string[] {
  const url = opts.url.trim();
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    throw new Error(`Invalid manga source URL: ${opts.url}`);
  }
  const args = ["--format", opts.format ?? "raw", "--output-dir", resolve(opts.outDir)];
  if (opts.skipExisting !== false) args.push("--skip-existing");
  if (opts.language) args.push("--language", opts.language);
  if (opts.scanlator) args.push("--scanlator", opts.scanlator);
  if (opts.skipPages) args.push("--skip-pages", opts.skipPages);
  if (opts.volumes) args.push("--volumes", opts.volumes);
  args.push(url, opts.chapters.trim() || "all");
  return args;
}

export function buildKoharuPipelineArgs(opts: KoharuPipelineOptions): string[] {
  if (!MANGA_PAGE_ID_RE.test(opts.pageId)) {
    throw new Error(`Invalid canonical Shenron manga page ID: ${opts.pageId}`);
  }
  return [
    opts.shenronBin,
    "manga",
    "pipeline",
    resolve(opts.imagePath),
    "--to",
    opts.targetLanguage,
    "--output",
    resolve(opts.outputPath),
    "--page-id",
    opts.pageId,
    "--source-sha256",
    opts.sourceSha256,
    "--image-sha256",
    opts.imageSha256,
    "--kind",
    "manga",
    "--device",
    opts.device ?? "cpu",
    "--json",
  ];
}

export async function runCommand(cmd: string[], cwd: string = REPO_ROOT): Promise<CommandResult> {
  const proc = Bun.spawn(cmd, {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { exitCode, stdout, stderr };
}

async function sha256File(filePath: string): Promise<string> {
  const bytes = await Bun.file(filePath).bytes();
  const hasher = new Bun.CryptoHasher("sha256");
  hasher.update(bytes);
  return hasher.digest("hex");
}

async function collectImagesRecursive(dir: string): Promise<string[]> {
  const results: string[] = [];
  const entries = await readdir(dir);
  for (const name of entries.toSorted((a, b) => a.localeCompare(b, undefined, { numeric: true }))) {
    const full = join(dir, name);
    const info = await stat(full);
    if (info.isDirectory()) {
      results.push(...(await collectImagesRecursive(full)));
    } else if (IMAGE_EXTENSIONS.has(extname(name).toLowerCase())) {
      results.push(full);
    }
  }
  return results;
}

export async function indexAcquiredPages(options: {
  inputDir: string;
  series: MangaSeriesCode;
  unit: MangaUnitKind;
  unitNumber: number;
  baseDir?: string;
}): Promise<MangaFactoryManifest> {
  const absInput = resolve(options.inputDir);
  const absBase = resolve(options.baseDir ?? absInput);
  const images = await collectImagesRecursive(absInput);
  if (images.length === 0) {
    throw new Error(`No manga page images found in ${absInput}`);
  }
  const entries: MangaManifestEntry[] = [];
  for (let i = 0; i < images.length; i++) {
    const imgPath = images[i]!;
    const digest = await sha256File(imgPath);
    entries.push({
      id: buildMangaPageId(options.series, options.unit, options.unitNumber, i + 1),
      sourceSha256: digest,
      imageSha256: digest,
      image: relative(absBase, imgPath).replaceAll("\\", "/"),
    });
  }
  return {
    schemaVersion: 1,
    generator: "shenron-manga-factory/v1",
    series: options.series,
    unit: options.unit,
    unitNumber: options.unitNumber,
    createdAt: new Date().toISOString(),
    entries,
  };
}

export async function buildMangaDownloader(outPath: string = DEFAULT_BINARY_PATH): Promise<string> {
  if (!existsSync(join(SUBMODULE_DIR, "go.mod"))) {
    throw new Error(
      `manga-downloader submodule not initialized at ${SUBMODULE_DIR}; run 'git submodule update --init --depth 1 manga-downloader'`,
    );
  }
  await mkdir(resolve(outPath, ".."), { recursive: true });
  const res = await runCommand(["go", "build", "-o", resolve(outPath), "."], SUBMODULE_DIR);
  if (res.exitCode !== 0) {
    throw new Error(
      `Failed to build manga-downloader (exit ${res.exitCode}): ${res.stderr.trim()}`,
    );
  }
  return resolve(outPath);
}

export async function inspectStatus(): Promise<FactoryStatus> {
  const submodulePresent = existsSync(join(SUBMODULE_DIR, "go.mod"));
  let submoduleCommit: string | null = null;
  if (submodulePresent) {
    const gitRes = await runCommand(["git", "submodule", "status", "manga-downloader"], REPO_ROOT);
    const match = gitRes.stdout.trim().match(/^[ +-]?([0-9a-f]{40})\s/);
    if (match) submoduleCommit = match[1]!;
  }
  const mangaDownloaderBin = resolveMangaDownloaderBin();
  const shenronBin = resolveShenronBin();
  return {
    schema: "shenron.manga-factory.status/v1",
    repoRoot: REPO_ROOT,
    submoduleDir: SUBMODULE_DIR,
    submodulePresent,
    submoduleCommit,
    mangaDownloaderBin,
    mangaDownloaderReady: existsSync(mangaDownloaderBin),
    goAvailable: Bun.which("go") !== null,
    shenronBin,
    shenronAvailable: Bun.which(shenronBin) !== null || existsSync(shenronBin),
    koharuCratesPresent:
      existsSync(join(REPO_ROOT, "crates", "koharu-pipeline")) &&
      existsSync(join(REPO_ROOT, "crates", "shenron-manga")),
  };
}

export interface ParsedCli {
  command: "status" | "build" | "list" | "acquire" | "index" | "run" | "help";
  positionals: string[];
  flags: Record<string, string | boolean>;
}

export function parseFactoryCliArgs(argv: string[]): ParsedCli {
  const commandRaw = argv[0] ?? "status";
  const allowed = new Set([
    "status",
    "build",
    "list",
    "acquire",
    "index",
    "run",
    "help",
    "--help",
    "-h",
  ]);
  const command =
    commandRaw === "--help" || commandRaw === "-h"
      ? "help"
      : allowed.has(commandRaw)
        ? (commandRaw as ParsedCli["command"])
        : "help";
  const positionals: string[] = [];
  const flags: Record<string, string | boolean> = {};
  const booleanFlags = new Set(["json", "dry-run", "skip-koharu", "no-skip-existing"]);
  for (let i = 1; i < argv.length; i++) {
    const token = argv[i]!;
    if (token.startsWith("--")) {
      const name = token.slice(2);
      if (booleanFlags.has(name)) {
        flags[name] = true;
      } else {
        const next = argv[i + 1];
        if (!next || next.startsWith("--")) {
          throw new Error(`Missing value for flag --${name}`);
        }
        flags[name] = next;
        i++;
      }
    } else {
      positionals.push(token);
    }
  }
  return { command, positionals, flags };
}

function getStringFlag(flags: Record<string, string | boolean>, name: string): string | undefined {
  const value = flags[name];
  return typeof value === "string" ? value : undefined;
}

function parseSeries(value: string | undefined): MangaSeriesCode {
  if (value === "DB" || value === "DBS") return value;
  throw new Error(`--series must be DB or DBS, got: ${value ?? "(missing)"}`);
}

function parseUnit(value: string | undefined): MangaUnitKind {
  if (!value) return "ch";
  if (value === "ch" || value === "vol" || value === "t") return value;
  throw new Error(`--unit must be ch, vol, or t, got: ${value}`);
}

async function ensureBinary(): Promise<string> {
  const bin = resolveMangaDownloaderBin();
  if (existsSync(bin)) return bin;
  return buildMangaDownloader(DEFAULT_BINARY_PATH);
}

async function main(): Promise<void> {
  const parsed = parseFactoryCliArgs(Bun.argv.slice(2));
  const jsonOutput = parsed.flags.json === true;
  const dryRun = parsed.flags["dry-run"] === true;

  if (parsed.command === "help") {
    console.log(
      [
        "Shenron Unified Manga Factory (manga-downloader + Shenron + Koharu/Kaku)",
        "",
        "Commands:",
        "  status [--json]                     Verify submodule, binary, Go, Shenron & Koharu readiness",
        "  build                               Compile ./manga-downloader to .cache/bin/manga-downloader",
        "  list <url> [--language fr] [--json] List chapters/languages/groups via manga-downloader",
        "  acquire <url> [chapters] --out <d>  Download raw chapter plates via manga-downloader",
        "  index --input <d> --series DBS ...  Hash plates into a canonical Shenron/Koharu manifest",
        "  run <url> [chapters] --series DBS   Full automatic factory: build -> acquire -> index -> Koharu",
      ].join("\n"),
    );
    return;
  }

  if (parsed.command === "status") {
    const status = await inspectStatus();
    if (jsonOutput) {
      console.log(JSON.stringify(status, null, 2));
    } else {
      console.log(
        `submodule: ${status.submodulePresent ? (status.submoduleCommit ?? "present") : "missing"}`,
      );
      console.log(
        `manga-downloader: ${status.mangaDownloaderReady ? status.mangaDownloaderBin : "not built (run: just ops manga-factory-build)"}`,
      );
      console.log(`go: ${status.goAvailable ? "available" : "missing"}`);
      console.log(`shenron: ${status.shenronAvailable ? status.shenronBin : "not in PATH"}`);
      console.log(`koharu crates: ${status.koharuCratesPresent ? "present" : "missing"}`);
    }
    return;
  }

  if (parsed.command === "build") {
    const bin = await buildMangaDownloader(DEFAULT_BINARY_PATH);
    console.log(jsonOutput ? JSON.stringify({ built: bin }) : `Built manga-downloader -> ${bin}`);
    return;
  }

  if (parsed.command === "list") {
    const url = parsed.positionals[0];
    if (!url) throw new Error("Usage: manga-factory.ts list <url> [--language <lang>] [--json]");
    const bin = await ensureBinary();
    const args = buildListArgs({
      url,
      language: getStringFlag(parsed.flags, "language"),
      scanlator: getStringFlag(parsed.flags, "scanlator"),
    });
    const res = await runCommand([bin, ...args]);
    if (res.exitCode !== 0) {
      throw new Error(`manga-downloader list failed (${res.exitCode}): ${res.stderr.trim()}`);
    }
    console.log(res.stdout.trim());
    return;
  }

  if (parsed.command === "acquire") {
    const url = parsed.positionals[0];
    const chapters = parsed.positionals[1] ?? "all";
    const outDir =
      getStringFlag(parsed.flags, "out") ?? join(REPO_ROOT, ".cache", "manga-factory", "raw");
    if (!url) throw new Error("Usage: manga-factory.ts acquire <url> [chapters] --out <dir>");
    const dlArgs = buildDownloadArgs({
      url,
      chapters,
      outDir,
      format: (getStringFlag(parsed.flags, "format") as DownloadFormat | undefined) ?? "raw",
      language: getStringFlag(parsed.flags, "language"),
      scanlator: getStringFlag(parsed.flags, "scanlator"),
      skipPages: getStringFlag(parsed.flags, "skip-pages"),
      volumes: getStringFlag(parsed.flags, "volumes"),
      skipExisting: parsed.flags["no-skip-existing"] !== true,
    });
    if (dryRun) {
      console.log(
        JSON.stringify(
          { dryRun: true, command: [resolveMangaDownloaderBin(), ...dlArgs] },
          null,
          2,
        ),
      );
      return;
    }
    const bin = await ensureBinary();
    await mkdir(resolve(outDir), { recursive: true });
    const res = await runCommand([bin, ...dlArgs]);
    if (res.exitCode !== 0) {
      throw new Error(`manga-downloader failed (${res.exitCode}): ${res.stderr.trim()}`);
    }
    console.log(
      jsonOutput
        ? JSON.stringify({ ok: true, outDir: resolve(outDir), command: [bin, ...dlArgs] }, null, 2)
        : `Acquired chapters (${chapters}) into ${resolve(outDir)}`,
    );
    return;
  }

  if (parsed.command === "index") {
    const inputDir = getStringFlag(parsed.flags, "input");
    if (!inputDir)
      throw new Error(
        "Usage: manga-factory.ts index --input <dir> --series <DB|DBS> [--unit ch] [--unit-number 1]",
      );
    const series = parseSeries(getStringFlag(parsed.flags, "series"));
    const unit = parseUnit(getStringFlag(parsed.flags, "unit"));
    const unitNumber = Number(getStringFlag(parsed.flags, "unit-number") ?? "1");
    const manifest = await indexAcquiredPages({ inputDir, series, unit, unitNumber });
    const outPath = getStringFlag(parsed.flags, "out");
    if (outPath) {
      await mkdir(resolve(outPath, ".."), { recursive: true });
      await Bun.write(resolve(outPath), `${JSON.stringify(manifest, null, 2)}\n`);
    }
    console.log(
      jsonOutput || !outPath
        ? JSON.stringify(manifest, null, 2)
        : `Indexed ${manifest.entries.length} plates -> ${resolve(outPath)}`,
    );
    return;
  }

  if (parsed.command === "run") {
    const url = parsed.positionals[0];
    const chapters = parsed.positionals[1] ?? "all";
    if (!url)
      throw new Error(
        "Usage: manga-factory.ts run <url> [chapters] --series <DB|DBS> [--out <dir>]",
      );
    const series = parseSeries(getStringFlag(parsed.flags, "series"));
    const unit = parseUnit(getStringFlag(parsed.flags, "unit"));
    const unitNumber = Number(getStringFlag(parsed.flags, "unit-number") ?? "1");
    const targetLanguage = getStringFlag(parsed.flags, "to") ?? "fr";
    const workDir = resolve(
      getStringFlag(parsed.flags, "out") ??
        join(REPO_ROOT, ".cache", "manga-factory", `${series}-${unit}${unitNumber}`),
    );
    const rawDir = join(workDir, "raw");
    const koharuDir = join(workDir, "koharu");
    const manifestPath = join(workDir, "manifest.json");
    const dlArgs = buildDownloadArgs({
      url,
      chapters,
      outDir: rawDir,
      format: "raw",
      language: getStringFlag(parsed.flags, "language"),
      scanlator: getStringFlag(parsed.flags, "scanlator"),
      skipPages: getStringFlag(parsed.flags, "skip-pages"),
      skipExisting: parsed.flags["no-skip-existing"] !== true,
    });

    if (dryRun) {
      console.log(
        JSON.stringify(
          {
            schema: "shenron.manga-factory.plan/v1",
            dryRun: true,
            workDir,
            rawDir,
            manifestPath,
            koharuDir,
            skipKoharu: parsed.flags["skip-koharu"] === true,
            downloadCommand: [resolveMangaDownloaderBin(), ...dlArgs],
            koharuTemplate: [
              resolveShenronBin(),
              "manga",
              "pipeline",
              "<plate>",
              "--to",
              targetLanguage,
              "--output",
              join(koharuDir, "<plate>.psd"),
              "--json",
            ],
          },
          null,
          2,
        ),
      );
      return;
    }

    const bin = await ensureBinary();
    await mkdir(rawDir, { recursive: true });
    const dlRes = await runCommand([bin, ...dlArgs]);
    if (dlRes.exitCode !== 0) {
      throw new Error(`Acquisition failed (${dlRes.exitCode}): ${dlRes.stderr.trim()}`);
    }

    const manifest = await indexAcquiredPages({
      inputDir: rawDir,
      series,
      unit,
      unitNumber,
      baseDir: rawDir,
    });
    await Bun.write(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

    const koharuResults: Array<{ pageId: string; output: string; ok: boolean; error?: string }> =
      [];
    if (parsed.flags["skip-koharu"] !== true) {
      const shenronBin = resolveShenronBin();
      await mkdir(koharuDir, { recursive: true });
      for (const entry of manifest.entries) {
        const imagePath = join(rawDir, entry.image);
        const outputPath = join(koharuDir, `${basename(entry.image, extname(entry.image))}.psd`);
        const cmd = buildKoharuPipelineArgs({
          shenronBin,
          imagePath,
          outputPath,
          targetLanguage,
          pageId: entry.id,
          sourceSha256: entry.sourceSha256,
          imageSha256: entry.imageSha256,
        });
        const res = await runCommand(cmd);
        koharuResults.push({
          pageId: entry.id,
          output: outputPath,
          ok: res.exitCode === 0,
          ...(res.exitCode === 0 ? {} : { error: res.stderr.trim() || `exit ${res.exitCode}` }),
        });
      }
    }

    const receipt = {
      schema: "shenron.manga-factory.receipt/v1",
      series,
      unit,
      unitNumber,
      workDir,
      manifestPath,
      pagesIndexed: manifest.entries.length,
      koharuProcessed: koharuResults.length,
      koharuFailed: koharuResults.filter((r) => !r.ok).length,
      koharuResults,
    };
    console.log(JSON.stringify(receipt, null, 2));
    if (receipt.koharuFailed > 0) {
      process.exitCode = 1;
    }
  }
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
