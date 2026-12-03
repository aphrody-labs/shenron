// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import {
  actionsSecrets,
  drift,
  expectedGithubSecrets,
  hasDrift,
  readEnvFile,
  repoSlug,
  workflowSecretNames,
  type SecretsManifest,
} from "./secrets-sync";

const manifest: SecretsManifest = {
  cloudflare: {
    accountEnv: "CLOUDFLARE_ACCOUNT_ID",
    workers: {
      site: { name: "site-worker", secrets: ["DATABASE_URL", "AUTH_SECRET"] },
      cdn: { name: "cdn-worker", secrets: [] },
    },
  },
};
const workflows = [
  "env:\n  T: ${{ secrets.CLOUDFLARE_API_TOKEN }}\n  G: ${{ secrets.GITHUB_TOKEN }}\n  D: ${{ secrets.DATABASE_URL }}",
  "all: ${{ toJSON(secrets) }}",
];

describe("secrets-sync", () => {
  test("collects workflow references without the Actions-provided token", () => {
    expect(workflowSecretNames(workflows)).toEqual(["CLOUDFLARE_API_TOKEN", "DATABASE_URL"]);
  });

  test("GitHub must hold every workflow reference and every Worker secret", () => {
    expect(expectedGithubSecrets(manifest, workflows)).toEqual([
      "AUTH_SECRET",
      "CLOUDFLARE_API_TOKEN",
      "DATABASE_URL",
    ]);
  });

  test("reports drift in both directions", () => {
    const report = drift(manifest, workflows, ["CLOUDFLARE_API_TOKEN"], {
      "site-worker": ["DATABASE_URL", "LEFTOVER"],
      "cdn-worker": [],
    });
    expect(report.githubMissing).toEqual(["AUTH_SECRET", "DATABASE_URL"]);
    expect(report.workers["site-worker"]).toEqual({
      missing: ["AUTH_SECRET"],
      undeclared: ["LEFTOVER"],
    });
    expect(hasDrift(report)).toBe(true);
    const clean = drift(
      manifest,
      workflows,
      ["AUTH_SECRET", "CLOUDFLARE_API_TOKEN", "DATABASE_URL"],
      {
        "site-worker": ["AUTH_SECRET", "DATABASE_URL"],
        "cdn-worker": [],
      },
    );
    expect(hasDrift(clean)).toBe(false);
  });

  test("reads Actions secrets JSON without the provided token or empty values", () => {
    expect(actionsSecrets(JSON.stringify({ github_token: "x", A: "1", B: "" }))).toEqual({
      A: "1",
    });
    expect(actionsSecrets(undefined)).toBeUndefined();
  });

  test("reads only the named env file, never the ambient environment", () => {
    const dir = mkdtempSync(join(tmpdir(), "secrets-sync-test-"));
    try {
      const file = join(dir, "prod.env");
      writeFileSync(file, 'DATABASE_URL=postgres://h/db\nOWNER_ID="42"\nEMPTY=\n');
      process.env.SECRETS_SYNC_AMBIENT_PROBE = "leak";
      expect(readEnvFile(file)).toEqual({
        DATABASE_URL: "postgres://h/db",
        OWNER_ID: "42",
      });
    } finally {
      delete process.env.SECRETS_SYNC_AMBIENT_PROBE;
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("derives the repository from Actions or a GitHub remote", () => {
    expect(repoSlug("o/r")).toBe("o/r");
    expect(repoSlug("", "https://github.com/aphrody-labs/shenron.git")).toBe(
      "aphrody-labs/shenron",
    );
    expect(repoSlug("", "git@github.com:o/r.git")).toBe("o/r");
    expect(() => repoSlug("", "https://gitlab.com/o/r.git")).toThrow();
  });
});
