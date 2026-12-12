// SPDX-License-Identifier: Apache-2.0
/**
 * S11 : la façade lit l'environnement à l'import, chaque cas tourne donc dans
 * un processus Bun isolé (aucune connexion, aucun réseau).
 */
import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const siteDir = join(import.meta.dir, "..");
const tmp = mkdtempSync(join(tmpdir(), "shenron-freeze-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

type Probe = {
  file: string | null;
  freeze: { reason: string; path: string | null } | null;
  exitCode: number;
  throws: string | null;
};

function probe(env: Record<string, string | undefined>, cwd = siteDir): Probe {
  const script = `
		const m = await import(${JSON.stringify(join(siteDir, "src", "lib", "databooks-freeze.ts"))});
		let throws = null;
		try { m.assertDatabooksWritable(); } catch (e) { throws = e instanceof m.DatabooksFrozenError ? e.code : String(e); }
		console.log(JSON.stringify({ file: m.DATABOOKS_FREEZE_FILE, freeze: m.databooksFreeze(), exitCode: m.DATABOOKS_FREEZE_EXIT_CODE, throws }));
	`;
  const base: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (
      v !== undefined &&
      k !== "DATABOOKS_FREEZE_FILE" &&
      k !== "DATABOOKS_FROZEN" &&
      k !== "NODE_ENV"
    ) {
      base[k] = v;
    }
  }
  for (const [k, v] of Object.entries(env)) if (v !== undefined) base[k] = v;
  const res = Bun.spawnSync([process.execPath, "--no-env-file", "-e", script], {
    cwd,
    env: base,
    stdout: "pipe",
    stderr: "pipe",
  });
  if (res.exitCode !== 0) throw new Error(res.stderr.toString());
  const lines = res.stdout.toString().trim().split(/\r?\n/);
  return JSON.parse(lines[lines.length - 1]!) as Probe;
}

describe("databooks-freeze (S11)", () => {
  it("dev + fichier dérivé absent -> libre", () => {
    const emptyCwd = mkdtempSync(join(tmp, "cwd-"));
    const r = probe({ NODE_ENV: "development" }, emptyCwd);
    expect(r.freeze).toBeNull();
    expect(r.throws).toBeNull();
    expect(r.file).toBe(join(emptyCwd, "..", "..", ".coord", "FREEZE-databooks.json"));
  });

  it("production + variable absente -> gelé", () => {
    const r = probe({ NODE_ENV: "production" });
    expect(r.file).toBeNull();
    expect(r.freeze).toEqual({ reason: "DATABOOKS_FREEZE_FILE non configuré", path: null });
    expect(r.throws).toBe("DATABOOKS_FROZEN");
  });

  it("production without an explicit freeze path ignores ambient dotenv files", () => {
    const isolatedCwd = mkdtempSync(join(tmp, "dotenv-"));
    const file = join(isolatedCwd, "unfrozen.json");
    writeFileSync(file, JSON.stringify({ frozen: false }));
    writeFileSync(
      join(isolatedCwd, ".env.local"),
      `DATABOOKS_FREEZE_FILE=${JSON.stringify(file)}\n`,
    );
    const r = probe({ NODE_ENV: "production" }, isolatedCwd);
    expect(r.file).toBeNull();
    expect(r.freeze).toEqual({ reason: "DATABOOKS_FREEZE_FILE non configuré", path: null });
    expect(r.throws).toBe("DATABOOKS_FROZEN");
  });

  it("production + variable -> fichier absent -> gelé", () => {
    const file = join(tmp, "absent.json");
    const r = probe({ NODE_ENV: "production", DATABOOKS_FREEZE_FILE: file });
    expect(r.file).toBe(file);
    expect(r.freeze).toEqual({ reason: "Fichier DATABOOKS_FREEZE_FILE introuvable", path: file });
    expect(r.throws).toBe("DATABOOKS_FROZEN");
  });

  it('fichier {"frozen": false} -> libre', () => {
    const file = join(tmp, "unfrozen.json");
    writeFileSync(file, JSON.stringify({ frozen: false }));
    const r = probe({ NODE_ENV: "production", DATABOOKS_FREEZE_FILE: file });
    expect(r.freeze).toBeNull();
    expect(r.throws).toBeNull();
  });

  it("autre contenu -> gelé avec la raison", () => {
    const file = join(tmp, "frozen.json");
    writeFileSync(file, JSON.stringify({ reason: "quarantaine" }));
    const r = probe({ DATABOOKS_FREEZE_FILE: file });
    expect(r.freeze).toEqual({ reason: "quarantaine", path: file });
    expect(r.throws).toBe("DATABOOKS_FROZEN");
    const raw = join(tmp, "raw.txt");
    writeFileSync(raw, "stop");
    expect(probe({ DATABOOKS_FREEZE_FILE: raw }).freeze?.reason).toBe("stop");
  });

  it("production + DATABOOKS_FROZEN=false sans fichier -> libre", () => {
    const r = probe({ NODE_ENV: "production", DATABOOKS_FROZEN: "false" });
    expect(r.file).toBeNull();
    expect(r.freeze).toBeNull();
    expect(r.throws).toBeNull();
  });

  it("production + DATABOOKS_FROZEN=true sans fichier -> gelé", () => {
    const r = probe({ NODE_ENV: "production", DATABOOKS_FROZEN: "true" });
    expect(r.file).toBeNull();
    expect(r.freeze).toEqual({ reason: "DATABOOKS_FROZEN=true", path: null });
    expect(r.throws).toBe("DATABOOKS_FROZEN");
  });

  it("DATABOOKS_FREEZE_FILE prime sur DATABOOKS_FROZEN=false", () => {
    const file = join(tmp, "frozen-priority.json");
    writeFileSync(file, JSON.stringify({ reason: "priorite-fichier" }));
    const r = probe({
      NODE_ENV: "production",
      DATABOOKS_FREEZE_FILE: file,
      DATABOOKS_FROZEN: "false",
    });
    expect(r.freeze).toEqual({ reason: "priorite-fichier", path: file });
    expect(r.throws).toBe("DATABOOKS_FROZEN");
  });

  it("code de sortie 3 inchangé", () => {
    expect(probe({ NODE_ENV: "development" }).exitCode).toBe(3);
  });
});
