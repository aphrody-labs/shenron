// SPDX-License-Identifier: Apache-2.0
import {
  bacFixture,
  bdmFixture,
  cmsFixture,
  cusFixture,
  msgFixture,
  pupFixture,
} from "./testing/dbxv2-fixtures";
import { describe, expect, test, beforeAll } from "bun:test";
import {
  initShenronRe,
  getDragonBallCatalog,
  scanAob,
  parseCus,
  parseCms,
  parseBdm,
  parseBac,
  parsePup,
  parseMsg,
  extractMsgText,
  parseEmb,
  triageCpk,
  extractCpkFile,
  decompressCrilayla,
  getXenoverse3PrototypeMap,
} from "./re-wasm.ts";

describe("shenron-re WASM pipeline", () => {
  beforeAll(async () => {
    await initShenronRe();
  });

  test("retrieves complete Dragon Ball Game Catalog (Steam + Android)", () => {
    const catalog = getDragonBallCatalog();
    expect(catalog.length).toBeGreaterThanOrEqual(10);

    // Steam games validation
    const dbxv2 = catalog.find((g) => g.steam_app_id === 454650);
    expect(dbxv2).toBeDefined();
    expect(dbxv2?.title).toBe("Dragon Ball Xenoverse 2");
    expect(dbxv2?.engine).toBe("carrot2");
    expect(dbxv2?.primary_formats).toContain(".cpk");
    expect(dbxv2?.canon_status).toBe("Canon Dérivé / Jeu Vidéo");

    const sparkingZero = catalog.find((g) => g.steam_app_id === 1790600);
    expect(sparkingZero).toBeDefined();
    expect(sparkingZero?.title).toBe("DRAGON BALL: Sparking! ZERO");
    expect(sparkingZero?.engine).toBe("unreal_engine5");

    const fighterZ = catalog.find((g) => g.steam_app_id === 678950);
    expect(fighterZ).toBeDefined();
    expect(fighterZ?.developer).toBe("Arc System Works");

    // Android games validation
    const legends = catalog.find((g) =>
      g.android_package_ids.includes("com.bandainamcoent.dblegends_ww"),
    );
    expect(legends).toBeDefined();
    expect(legends?.engine).toBe("unity");

    const dokkan = catalog.find((g) =>
      g.android_package_ids.includes("com.bandainamcoent.dbszdokkanww"),
    );
    expect(dokkan).toBeDefined();
    expect(dokkan?.engine).toBe("cocos2dx");
  });

  test("retrieves a connected, source-attributed Xenoverse 3 prototype map", () => {
    const map = getXenoverse3PrototypeMap();
    expect(map.era).toBe("AGE 1000");
    expect(map.status).toBe("original_prototype_schematic");
    expect(map.zones.map(({ id }) => id)).toContain("glacier-expedition");
    expect(map.landmarks.every(({ source }) => source.startsWith("https://"))).toBe(true);
    expect(map.routes.some(({ from, to }) => from === "west-city" && to === "central-plaza")).toBe(
      true,
    );
    expect(map.caveat).toContain("unreleased");
  });

  test("scans memory signatures via wasm_scan_aob", () => {
    const memory = new Uint8Array([0x90, 0x48, 0x89, 0x5c, 0x24, 0x10, 0xc3]);
    const matches = scanAob(memory, "48 89 ?? 24");
    expect(matches).toEqual([1]);
  });

  test("decodes CUS skillsets and skills across categories via wasm_parse_cus", () => {
    const cus = parseCus(
      cusFixture(7, [
        { category: "super", shortName: "KMHM", id1: 12 },
        { category: "awoken", shortName: "SSJ3", id1: 99 },
      ]),
    );
    expect(cus.skillsets.length).toBe(1);
    expect(cus.skillsets[0]?.id).toBe(7);
    expect(cus.skills.length).toBe(2);
    expect(cus.skills[0]).toMatchObject({ category: "super", short_name: "KMHM", id1: 12 });
    expect(cus.skills[1]).toMatchObject({ category: "awoken", short_name: "SSJ3", id1: 99 });
  });

  test("triages and extracts files from a CRIWARE CPK archive", () => {
    const content = new TextEncoder().encode("Instant Transmission Skill Data");
    const encoder = new TextEncoder();

    // Canonical @UTF table: 0x20-byte header, schema, rows, string pool; offsets relative to 8.
    type Cell = { type: 0x04 | 0x06 | 0x0a; value: number | string };
    function utfTable(name: string, columns: string[], rows: Cell[][]): Uint8Array {
      let pool = "";
      const offsets = new Map<string, number>();
      const intern = (text: string): number => {
        const known = offsets.get(text);
        if (known !== undefined) return known;
        const offset = encoder.encode(pool).length;
        pool += `${text}\0`;
        offsets.set(text, offset);
        return offset;
      };
      intern("<NULL>");
      const nameOffset = intern(name);
      const size = (type: Cell["type"]) => (type === 0x06 ? 8 : 4);
      const first = rows[0]!;
      const rowSize = first.reduce((sum, cell) => sum + size(cell.type), 0);
      const schemaLen = columns.length * 5;
      const rowsAt = 0x20 + schemaLen;
      const rowBytes = new Uint8Array(rowSize * rows.length);
      const rowView = new DataView(rowBytes.buffer);
      let cursor = 0;
      for (const row of rows) {
        for (const cell of row) {
          if (cell.type === 0x06) rowView.setBigUint64(cursor, BigInt(cell.value), false);
          else if (cell.type === 0x0a) rowView.setUint32(cursor, intern(String(cell.value)), false);
          else rowView.setUint32(cursor, Number(cell.value), false);
          cursor += size(cell.type);
        }
      }
      const columnOffsets = columns.map(intern);
      const poolBytes = encoder.encode(pool);
      const stringsAt = rowsAt + rowBytes.length;
      const end = stringsAt + poolBytes.length;
      const out = new Uint8Array(end);
      const view = new DataView(out.buffer);
      out.set(encoder.encode("@UTF"), 0);
      view.setUint32(4, end - 8, false);
      view.setUint8(9, 1); // UTF-8 strings
      view.setUint16(10, rowsAt - 8, false);
      view.setUint32(12, stringsAt - 8, false);
      view.setUint32(16, end - 8, false);
      view.setUint32(20, nameOffset, false);
      view.setUint16(24, columns.length, false);
      view.setUint16(26, rowSize, false);
      view.setUint32(28, rows.length, false);
      columns.forEach((_, index) => {
        out[0x20 + index * 5] = 0x50 | first[index]!.type; // name + per-row storage
        view.setUint32(0x20 + index * 5 + 1, columnOffsets[index]!, false);
      });
      out.set(rowBytes, rowsAt);
      out.set(poolBytes, stringsAt);
      return out;
    }
    function container(magic: string, table: Uint8Array): Uint8Array {
      const out = new Uint8Array(16 + table.length);
      out.set(encoder.encode(magic), 0);
      new DataView(out.buffer).setUint32(8, table.length, true);
      out.set(table, 16);
      return out;
    }

    const tocOffset = 0x800;
    const contentOffset = 0x1000;
    const toc = utfTable(
      "CpkTocInfo",
      ["DirName", "FileName", "FileSize", "ExtractSize", "FileOffset"],
      [
        [
          { type: 0x0a, value: "system" },
          { type: 0x0a, value: "skills.cus" },
          { type: 0x04, value: content.length },
          { type: 0x04, value: content.length },
          // File offsets count from the TOC, which precedes the content.
          { type: 0x06, value: contentOffset - tocOffset },
        ],
      ],
    );
    const header = utfTable(
      "CpkHeader",
      ["ContentOffset", "TocOffset"],
      [
        [
          { type: 0x06, value: contentOffset },
          { type: 0x06, value: tocOffset },
        ],
      ],
    );
    const buffer = new Uint8Array(contentOffset + content.length);
    buffer.set(container("CPK ", header), 0);
    buffer.set(container("TOC ", toc), tocOffset);
    buffer.set(content, contentOffset);

    const triage = triageCpk(buffer);
    expect(triage.total_files).toBe(1);
    expect(triage.total_file_size).toBe(content.length);
    expect(triage.compression_detected).toBe(false);
    expect(triage.entries[0]?.dir_name).toBe("system");
    expect(triage.entries[0]?.file_offset).toBe(contentOffset);

    expect(extractCpkFile(buffer, "system/skills.cus")).toEqual(content);
    expect(extractCpkFile(buffer, "skills.cus")).toEqual(content);
  });

  test("decompresses CRILAYLA compressed buffer", () => {
    const original = new Uint8Array(0x100 + 20);
    for (let i = 0; i < original.length; i++) {
      original[i] = (i * 5 + 13) % 256;
    }

    // Literal-only bitstream: each byte, last first, is a 0 flag bit then 8 data bits, packed
    // most significant bit first; the decoder reads the stream backwards.
    const payload = original.subarray(0x100);
    const bits: number[] = [];
    for (let i = payload.length - 1; i >= 0; i--) {
      bits.push(0);
      for (let bit = 7; bit >= 0; bit--) bits.push((payload[i]! >> bit) & 1);
    }
    const stream: number[] = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let bit = 0; bit < 8; bit++) byte = (byte << 1) | (bits[i + bit] ?? 0);
      stream.push(byte);
    }
    stream.reverse();

    const compressed = new Uint8Array(16 + stream.length + 0x100);
    const view = new DataView(compressed.buffer);
    compressed.set(new TextEncoder().encode("CRILAYLA"), 0);
    view.setUint32(8, payload.length, true);
    view.setUint32(12, stream.length, true);
    compressed.set(stream, 16);
    compressed.set(original.subarray(0, 0x100), 16 + stream.length);

    expect(decompressCrilayla(compressed)).toEqual(original);
    expect(decompressCrilayla(new Uint8Array(stream), payload.length)).toEqual(payload);
  });

  test("decodes BDM (Battle Damage Matrix) definitions via wasm_parse_bdm", () => {
    const bdm = parseBdm(
      bdmFixture([
        { id: 100, damageType: 3, amount: 250, victimStun: 30 },
        { id: 101, damageType: 8, amount: 500, victimStun: 42 },
      ]),
    );
    expect(bdm.entries.length).toBe(2);
    expect(bdm.entries[0]?.id).toBe(100);
    expect(bdm.entries[0]?.damage_type).toBe("Standard");
    expect(bdm.entries[0]?.base_damage).toBe(250);
    expect(bdm.entries[1]?.damage_type).toBe("Knockback");
    expect(bdm.entries[1]?.hitstun_frames).toBe(42);
  });

  test("decodes BAC (Battle Action Code) movesets via wasm_parse_bac", () => {
    const bac = parseBac(bacFixture(4, 8, 4, 250));
    expect(bac.moves.length).toBe(1);
    expect(bac.moves[0]?.move_id).toBe(1);
    expect(bac.moves[0]?.total_frames).toBe(30);
    expect(bac.moves[0]?.startup_frames).toBe(8);
    expect(bac.moves[0]?.hitboxes[0]?.damage).toBe(250);
  });

  test("decodes CMS (Character Model Spec) roster via wasm_parse_cms", () => {
    const cms = parseCms(
      cmsFixture([
        { id: 0, shortName: "GOK" },
        { id: 16, shortName: "VGT" },
        { id: 999, shortName: "FRI" },
      ]),
    );
    expect(cms.entries.length).toBe(3);
    expect(cms.entries[0]).toEqual({ id: 0, short_name: "GOK" });
    expect(cms.entries[1]?.id).toBe(16);
    expect(cms.entries[2]?.short_name).toBe("FRI");
  });

  test("decodes PUP (Power-Up Parameters) transformation presets via wasm_parse_pup", () => {
    const pup = parsePup(
      pupFixture([
        { id: 200, health: 1.2, duration: 800 },
        { id: 201, health: 0.0, duration: 300 },
      ]),
    );
    expect(pup.entries.length).toBe(2);
    expect(pup.entries[0]?.id).toBe(200);
    expect(pup.entries[0]?.health).toBeCloseTo(1.2);
    expect(pup.entries[0]?.duration).toBe(800);
    expect(pup.entries[0]?.f_20).toBe(0);
    expect(pup.entries[0]?.cmn_effect_id).toBe(-1);
    expect(pup.entries[1]?.duration).toBe(300);
  });

  test("decodes MSG (Message) strings via wasm_parse_msg", () => {
    const buffer = msgFixture(["Kamehameha", "Super Saiyan"]);
    const msg = parseMsg(buffer);
    expect(msg.entries.length).toBe(2);
    expect(msg.entries[0]?.lines[0]).toBe("Kamehameha");
    expect(msg.entries[1]?.lines[0]).toBe("Super Saiyan");
  });

  test("extracts permissive MSG text runs via WASM", () => {
    const bytes = new Uint8Array([
      0,
      0,
      ...Array.from("Hello", (char) => char.charCodeAt(0)).flatMap((code) => [code, 0]),
    ]);
    expect(extractMsgText("quest.msg", bytes)).toEqual({
      file: "quest.msg",
      count: 1,
      strings: ["Hello"],
    });
  });

  test("validates EMB texture entries via WASM without copying payloads", () => {
    const bytes = new Uint8Array(60);
    bytes.set([0x23, 0x45, 0x4d, 0x42], 0); // #EMB
    const view = new DataView(bytes.buffer);
    view.setInt32(12, 1, true);
    view.setInt32(24, 32, true);
    view.setInt32(28, 40, true);
    view.setInt32(32, 12, true);
    view.setInt32(36, 4, true);
    view.setInt32(40, 48, true);
    bytes.set([0x44, 0x44, 0x53, 0x21], 44);
    bytes.set(new TextEncoder().encode("texture.dds\0"), 48);

    expect(parseEmb(bytes)).toEqual({
      entries: [{ name: "texture.dds", offset: 44, sizeBytes: 4 }],
    });
  });
});
