// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { classifyChangedPaths, loadManifest, validateEnvironment } from "./check-deploy-env";

describe("unified Bun/Rust deploy environment & independent lane routing", () => {
  test("repository infra/environment.json passes all zero-Cargo checks", () => {
    const report = validateEnvironment();
    expect(report.problems).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.primary).toBe("native");
    expect(report.bun_channel).toBe("canary");
  });

  test("Rust-only changes trigger ONLY the rust lane (never blocking or rebuilding Bun)", () => {
    const manifest = loadManifest();
    const plan = classifyChangedPaths(manifest, "a", "b", [
      "crates/shenron-api/src/v1.rs",
      "Cargo.lock",
    ]);
    expect(plan.lanes).toEqual(["rust"]);
    expect(plan.services).toEqual(["backend"]);
    expect(plan.unclassified).toEqual([]);
  });

  test("Site-only changes trigger ONLY the site lane (never blocking or rebuilding Rust/Bot)", () => {
    const manifest = loadManifest();
    const plan = classifyChangedPaths(manifest, "a", "b", [
      "apps/site/src/components/SiteFooter.tsx",
    ]);
    expect(plan.lanes).toEqual(["site"]);
    // The site is the Cloudflare Worker: no n3 service restarts for it.
    expect(plan.services).toEqual([]);
  });

  test("Bot-only changes trigger ONLY the bot lane (never blocking or rebuilding Rust/Site)", () => {
    const manifest = loadManifest();
    const plan = classifyChangedPaths(manifest, "a", "b", ["apps/bot/src/commands/ping.ts"]);
    expect(plan.lanes).toEqual(["bot"]);
    expect(plan.services).toEqual(["bot"]);
  });

  test("Shared packages/* changes trigger Bun lanes only, never Rust", () => {
    const manifest = loadManifest();
    const plan = classifyChangedPaths(manifest, "a", "b", [
      "packages/ui/src/navigation/ShellSidebar.tsx",
    ]);
    expect(plan.lanes).toEqual(["bot", "site"]);
    expect(plan.services).toEqual(["bot"]);
  });

  test("Test-only edits trigger zero deploy lanes", () => {
    const manifest = loadManifest();
    const plan = classifyChangedPaths(manifest, "a", "b", [
      "apps/site/tests/sitemap-entries.test.ts",
      "packages/ui/test/model3d.test.ts",
      "scripts/audit/shared-boundaries.test.ts",
    ]);
    expect(plan.lanes).toEqual([]);
    expect(plan.services).toEqual([]);
  });
});
