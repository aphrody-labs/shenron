import { describe, expect, test } from "bun:test";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import config from "../next.config";
import { WASM_ROUTE_PREFIXES } from "../src/lib/csp-wasm-routes";

const nextConfig = await config("phase-test", {});
const rules = (await nextConfig.headers?.()) ?? [];
const REPORT_ONLY = "Content-Security-Policy-Report-Only";

/** Every script-src Report-Only value that applies to `pathname`, one per matching rule. */
function scriptPolicies(pathname: string): string[] {
  return rules.flatMap((rule) => {
    const header = rule.headers.find((entry) => entry.key === REPORT_ONLY);
    if (!header) return [];
    const matches = getPathMatch(rule.source, { removeUnnamedParams: true, strict: true });
    return matches(pathname) ? [header.value] : [];
  });
}

describe("script-src Wasm policy", () => {
  test("wasm-unsafe-eval is granted on every route that instantiates Wasm and its subpaths", () => {
    for (const prefix of WASM_ROUTE_PREFIXES) {
      for (const pathname of [prefix, `${prefix}/sub`, `${prefix}/a/b`]) {
        const policies = scriptPolicies(pathname);
        expect(policies).toHaveLength(1);
        expect(policies[0]).toContain("'wasm-unsafe-eval'");
      }
    }
  });

  test("dead game routes never carry the Wasm policy", () => {
    for (const dead of [
      "/games/xenoverse-2",
      "/games/budokai-tenkaichi-3",
      "/games/dragon-pixel",
    ]) {
      expect(WASM_ROUTE_PREFIXES).not.toContain(dead);
    }
  });

  test("wasm-unsafe-eval is absent everywhere else, with exactly one policy per path", () => {
    for (const pathname of [
      "/",
      "/wiki",
      "/wiki/games/some-game",
      "/games",
      "/games/xenoverse-2",
      "/games/bingo",
      "/admin",
      "/admin/dashboards",
      "/asking",
      "/api/health",
    ]) {
      const policies = scriptPolicies(pathname);
      expect(policies).toHaveLength(1);
      expect(policies[0]).not.toContain("wasm-unsafe-eval");
    }
  });

  test("the enforced Content-Security-Policy never grants script execution", () => {
    const enforced = rules.flatMap((rule) =>
      rule.headers.filter((entry) => entry.key === "Content-Security-Policy"),
    );
    expect(enforced.length).toBeGreaterThan(0);
    for (const header of enforced) expect(header.value).not.toContain("script-src");
  });
});
