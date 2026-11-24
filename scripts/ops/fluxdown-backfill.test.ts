// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  buildFluxDownCdnPath,
  MEDIA_TARGETS,
  parseFluxDownTaskId,
  readWranglerManifestPrefix,
  sniffImageMagic,
} from "./fluxdown-backfill";
import { parseRcloneR2Section } from "./web-engine-cdn";

describe("fluxdown-backfill CDN & DB pipeline", () => {
  test("sniffImageMagic identifies JPEG, PNG, WebP, GIF, AVIF and rejects HTML/empty payloads", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]);
    const avif = new Uint8Array([
      0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66,
    ]);
    const html = new TextEncoder().encode("<!doctype html><html>404</html>");

    expect(sniffImageMagic(jpeg)).toEqual({ ext: "jpg", mime: "image/jpeg" });
    expect(sniffImageMagic(png)).toEqual({ ext: "png", mime: "image/png" });
    expect(sniffImageMagic(webp)).toEqual({ ext: "webp", mime: "image/webp" });
    expect(sniffImageMagic(gif)).toEqual({ ext: "gif", mime: "image/gif" });
    expect(sniffImageMagic(avif)).toEqual({ ext: "avif", mime: "image/avif" });
    expect(sniffImageMagic(html)).toBeNull();
    expect(sniffImageMagic(new Uint8Array(4))).toBeNull();
  });

  test("buildFluxDownCdnPath generates content-addressed immutable CDN paths", () => {
    const sha = "a".repeat(64);
    expect(buildFluxDownCdnPath("episodes", sha, "jpg")).toBe(
      `/assets/fluxdown/episodes/${sha}.jpg`,
    );
    expect(MEDIA_TARGETS.map((t) => t.key)).toEqual([
      "episodes",
      "sagas",
      "games",
      "databooks",
      "cards",
      "news",
    ]);
  });

  test("readWranglerManifestPrefix resolves the live Worker R2 manifest prefix", () => {
    const prefix = readWranglerManifestPrefix();
    expect(prefix).toMatch(/^_migration\/manifests\/[a-z0-9-]+\/$/);
  });

  test("parseRcloneR2Section parses static R2 credentials from INI cleanly", () => {
    const ini = [
      "[local]",
      "type = local",
      "",
      "[r2]",
      "type = s3",
      "provider = Cloudflare",
      "endpoint = https://example.r2.cloudflarestorage.com/",
      "access_key_id = test-key",
      "secret_access_key = test-secret",
    ].join("\n");
    expect(parseRcloneR2Section(ini, "r2")).toEqual({
      endpoint: "https://example.r2.cloudflarestorage.com",
      accessKeyId: "test-key",
      secretAccessKey: "test-secret",
    });
    expect(parseRcloneR2Section(ini, "missing")).toBeNull();
  });

  test("parseFluxDownTaskId parses FluxDown CLI array and object outputs", () => {
    expect(parseFluxDownTaskId('["01a20dd4-f253-769f-9060-22d36d37fd02"]')).toBe(
      "01a20dd4-f253-769f-9060-22d36d37fd02",
    );
    expect(parseFluxDownTaskId('{"taskId":"abc-123"}')).toBe("abc-123");
    expect(parseFluxDownTaskId("not-json")).toBeUndefined();
  });
});
