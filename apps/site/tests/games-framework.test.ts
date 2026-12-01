// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "bun:test";
import {
  SHENRON_GAME_CODECS,
  SHENRON_GAMES_CDN_ORIGIN,
  formatBytesCompact,
  inspectGameBinary,
  normalizeGameCdnUrl,
} from "../src/lib/games-framework";

describe("Shenron Games Framework — Binary Codecs & CDN Normalization", () => {
  it("normalizes dead LAN/local origins to public Cloudflare R2 CDN", () => {
    expect(normalizeGameCdnUrl("http://10.200.77.1:8800", "/Game/DBXV2")).toBe(
      `${SHENRON_GAMES_CDN_ORIGIN}/Game/DBXV2`,
    );
    expect(normalizeGameCdnUrl(null, "Game/DBFZ")).toBe(`${SHENRON_GAMES_CDN_ORIGIN}/Game/DBFZ`);
    expect(normalizeGameCdnUrl("https://cdn.dragonballfr.com/", "/Game/Kakarot")).toBe(
      "https://cdn.dragonballfr.com/Game/Kakarot",
    );
  });

  it("detects CriWare CPK, Dimps EMB/EMD, glTF GLB, DDS, AFS2 audio, WebP, and UE PAK zero-copy", () => {
    const cpk = new Uint8Array([0x43, 0x50, 0x4b, 0x20, 0, 0, 0, 0, 16, 0, 0, 0, 0, 0, 0, 0]);
    expect(inspectGameBinary("data.cpk", cpk).codecId).toBe("cri-cpk");

    const emb = new Uint8Array([0x23, 0x45, 0x4d, 0x42, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 0]);
    const embRes = inspectGameBinary("goku.emb", emb);
    expect(embRes.codecId).toBe("dimps-emb");
    expect(embRes.details.fileCount).toBe(5);

    const emd = new Uint8Array([0x23, 0x45, 0x4d, 0x44, 0, 0, 32, 0, 0, 0, 0, 0]);
    expect(inspectGameBinary("goku.emd", emd).codecId).toBe("dimps-emd");

    const glb = new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 128, 0, 0, 0]);
    const glbRes = inspectGameBinary("shenron.glb", glb);
    expect(glbRes.codecId).toBe("gltf-glb");
    expect(glbRes.details.version).toBe(2);

    const dds = new Uint8Array(20);
    dds.set([0x44, 0x44, 0x53, 0x20], 0);
    new DataView(dds.buffer).setUint32(12, 512, true);
    new DataView(dds.buffer).setUint32(16, 1024, true);
    const ddsRes = inspectGameBinary("aura.dds", dds);
    expect(ddsRes.codecId).toBe("dds-texture");
    expect(ddsRes.details.width).toBe(1024);
    expect(ddsRes.details.height).toBe(512);

    const awb = new Uint8Array([0x41, 0x46, 0x53, 0x32, 0, 0, 0, 0, 12, 0, 0, 0]);
    expect(inspectGameBinary("voice.awb", awb).codecId).toBe("cri-audio");

    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 20, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(inspectGameBinary("sheet.webp", webp).codecId).toBe("webp-sprite");

    const pak = new Uint8Array([0xe1, 0x12, 0x6f, 0x5a, 0, 0, 0, 0]);
    expect(inspectGameBinary("pakchunk0.pak", pak).codecId).toBe("ue-pak");
  });

  it("formats compact byte sizes and exposes all core codecs", () => {
    expect(SHENRON_GAME_CODECS.length).toBeGreaterThanOrEqual(8);
    expect(formatBytesCompact(0)).toBe("0 o");
    expect(formatBytesCompact(40_089_475_567)).toContain("Go");
  });
});
