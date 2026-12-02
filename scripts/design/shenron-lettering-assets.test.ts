// SPDX-License-Identifier: Apache-2.0
// Shenron Lettering faces are committed source assets (apps/site/public/fonts/shenron-lettering):
// this guard keeps them consistent with their metadata instead of rebuilding them.
import { expect, test } from "bun:test";
import metadata from "../../apps/site/public/fonts/shenron-lettering/metadata.json";

const ROOT = `${import.meta.dir}/../../apps/site/public/fonts/shenron-lettering`;

test("lettering coverage is deliberately bounded to the real source outlines", () => {
  expect(Object.keys(metadata.glyphs).toSorted().join("")).toBe(metadata.coverage);
  expect(metadata.coverage).toBe("ABCDEFGLNR");
  expect(metadata.coverage).not.toContain("O");
  expect(metadata.unitsPerEm).toBe(1000);
  expect(metadata.capHeight).toBe(800);
  expect(metadata.glyphs.D.contours).toBe(2);
  expect(metadata.glyphs.R.contours).toBe(2);
  expect(metadata.glyphs.A.contours).toBe(2);
  expect(metadata.glyphs.B.contours).toBe(3);
  for (const glyph of Object.values(metadata.glyphs)) {
    expect(glyph.advance).toBeGreaterThan(glyph.bounds[2]!);
    expect(glyph.bounds[0]!).toBeGreaterThanOrEqual(39);
    expect(glyph.bounds[1]!).toBeGreaterThanOrEqual(-1);
    expect(glyph.bounds[3]!).toBeLessThanOrEqual(801);
  }
});

test("committed TTF and WOFF2 faces match their recorded sizes and headers", async () => {
  const ttf = Buffer.from(await Bun.file(`${ROOT}/ShenronLettering-Bold.ttf`).arrayBuffer());
  const woff2 = Buffer.from(await Bun.file(`${ROOT}/ShenronLettering-Bold.woff2`).arrayBuffer());
  expect(ttf.readUInt32BE(0)).toBe(0x00010000);
  expect(ttf.length).toBe(metadata.ttfBytes);
  expect(woff2.toString("ascii", 0, 4)).toBe("wOF2");
  expect(woff2.readUInt32BE(8)).toBe(woff2.length);
  expect(woff2.length).toBe(metadata.woff2Bytes);
});
