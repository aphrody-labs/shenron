// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, it } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildDownloadArgs,
  buildKoharuPipelineArgs,
  buildListArgs,
  buildMangaPageId,
  indexAcquiredPages,
  inspectStatus,
  parseFactoryCliArgs,
} from "./manga-factory";

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("manga-factory unified pipeline", () => {
  it("formats canonical Shenron/Koharu page IDs and rejects invalid ones", () => {
    expect(buildMangaPageId("DBS", "ch", 101, 1)).toBe("DBS:ch101:1");
    expect(buildMangaPageId("DB", "vol", 42, 19)).toBe("DB:vol42:19");
    expect(() => buildMangaPageId("DBS", "ch", 101, 0)).toThrow();
    expect(() => buildMangaPageId("DBS", "ch", -1, 1)).toThrow();
  });

  it("builds manga-downloader list and raw acquisition commands safely", () => {
    expect(
      buildListArgs({
        url: "https://mangadex.org/title/example",
        language: "fr",
        scanlator: "dbfr",
      }),
    ).toEqual([
      "list",
      "--json",
      "--language",
      "fr",
      "--scanlator",
      "dbfr",
      "https://mangadex.org/title/example",
    ]);

    const dl = buildDownloadArgs({
      url: "https://mangadex.org/title/example",
      chapters: "101-103",
      outDir: "/tmp/manga-out",
      language: "ja",
      skipPages: "1,last",
    });
    expect(dl).toEqual([
      "--format",
      "raw",
      "--output-dir",
      "/tmp/manga-out",
      "--skip-existing",
      "--language",
      "ja",
      "--skip-pages",
      "1,last",
      "https://mangadex.org/title/example",
      "101-103",
    ]);

    expect(() => buildListArgs({ url: "file:///etc/passwd" })).toThrow();
  });

  it("builds Koharu/Kaku pipeline invocations with SHA-256 provenance", () => {
    const sha = "a".repeat(64);
    const args = buildKoharuPipelineArgs({
      shenronBin: "shenron",
      imagePath: "/tmp/001.webp",
      outputPath: "/tmp/001.psd",
      targetLanguage: "fr",
      pageId: "DBS:ch101:1",
      sourceSha256: sha,
      imageSha256: sha,
    });
    expect(args).toEqual([
      "shenron",
      "manga",
      "pipeline",
      "/tmp/001.webp",
      "--to",
      "fr",
      "--output",
      "/tmp/001.psd",
      "--page-id",
      "DBS:ch101:1",
      "--source-sha256",
      sha,
      "--image-sha256",
      sha,
      "--kind",
      "manga",
      "--device",
      "cpu",
      "--json",
    ]);
  });

  it("indexes acquired chapter images in natural page order with SHA-256 digests", async () => {
    const dir = await mkdtemp(join(tmpdir(), "shenron-manga-factory-"));
    tempDirs.push(dir);
    await Bun.write(join(dir, "10.webp"), new Uint8Array([10, 11, 12]));
    await Bun.write(join(dir, "2.webp"), new Uint8Array([2, 3, 4]));
    await Bun.write(join(dir, "1.png"), new Uint8Array([1, 2, 3]));
    await Bun.write(join(dir, "notes.txt"), "ignored");

    const manifest = await indexAcquiredPages({
      inputDir: dir,
      series: "DBS",
      unit: "ch",
      unitNumber: 101,
    });

    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.entries.map((e) => [e.id, e.image])).toEqual([
      ["DBS:ch101:1", "1.png"],
      ["DBS:ch101:2", "2.webp"],
      ["DBS:ch101:3", "10.webp"],
    ]);
    for (const entry of manifest.entries) {
      expect(entry.sourceSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(entry.imageSha256).toBe(entry.sourceSha256);
    }
  });

  it("parses CLI flags and reports in-tree submodule + Koharu status", async () => {
    const parsed = parseFactoryCliArgs([
      "run",
      "https://mangadex.org/title/example",
      "101",
      "--series",
      "DBS",
      "--dry-run",
      "--json",
    ]);
    expect(parsed.command).toBe("run");
    expect(parsed.positionals).toEqual(["https://mangadex.org/title/example", "101"]);
    expect(parsed.flags).toEqual({ series: "DBS", "dry-run": true, json: true });

    const status = await inspectStatus();
    expect(typeof status.submodulePresent).toBe("boolean");
    expect(status.koharuCratesPresent).toBe(true);
    if (status.submodulePresent) {
      expect(status.submoduleCommit).toMatch(/^[0-9a-f]{40}$/);
    }
  });
});
