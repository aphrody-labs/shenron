import { describe, expect, test } from "bun:test";
import {
  SHENRON_ALLOWED_HOSTS,
  SHENRON_TRUSTED_ORIGINS,
  botTrustedOrigins as rootBotTrustedOrigins,
} from "../src/index";
import { botTrustedOrigins, siteAllowedHosts, siteTrustedOrigins } from "../src/origins";

const production = { production: true } as const;
const development = { production: false } as const;

const policies = {
  siteAllowedHosts,
  siteTrustedOrigins,
  botTrustedOrigins,
} as const;

describe("S2 — origin policy", () => {
  for (const [name, policy] of Object.entries(policies)) {
    test(`${name}: production has no wildcard and no localhost`, () => {
      const list = policy(production);
      expect(list.length).toBeGreaterThan(0);
      for (const entry of list) {
        expect(entry).not.toContain("*");
        expect(entry).not.toContain("localhost");
        expect(entry).not.toContain("127.0.0.1");
      }
    });

    test(`${name}: development keeps localhost on top of production`, () => {
      const dev = policy(development);
      expect(dev.some((entry) => entry.includes("localhost"))).toBe(true);
      expect(dev.slice(0, policy(production).length)).toEqual(policy(production));
      for (const entry of dev) expect(entry).not.toContain("*");
    });

    test(`${name}: no Vercel host is trusted`, () => {
      expect(policy(production).some((entry) => entry.includes("vercel"))).toBe(false);
    });

    test(`${name}: returns a fresh array on every call`, () => {
      const first = policy(production);
      first.push("https://evil.example");
      expect(policy(production)).not.toContain("https://evil.example");
    });
  }

  test("exact production lists (canonical hosts only, no wildcard, no localhost)", () => {
    expect(siteAllowedHosts(production)).toEqual([
      "dragonballfr.com",
      "www.dragonballfr.com",
      "tv.dragonballfr.com",
      "api.dragonballfr.com",
    ]);
    expect(siteTrustedOrigins(production)).toEqual([
      "https://dragonballfr.com",
      "https://www.dragonballfr.com",
      "https://tv.dragonballfr.com",
      "https://api.dragonballfr.com",
    ]);
    expect(botTrustedOrigins(production)).toEqual([
      "https://dragonballfr.com",
      "https://www.dragonballfr.com",
      "https://tv.dragonballfr.com",
      "https://api.dragonballfr.com",
      "https://bot.dragonballfr.com",
    ]);
  });

  test("exact development additions", () => {
    expect(siteAllowedHosts(development)).toContain("localhost:3000");
    expect(siteAllowedHosts(development)).toContain("127.0.0.1:3001");
    expect(siteTrustedOrigins(development)).toContain("http://localhost:3000");
    expect(siteTrustedOrigins(development)).toContain("http://127.0.0.1:3001");
    expect(botTrustedOrigins(development)).toEqual([
      ...botTrustedOrigins(production),
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:5006",
    ]);
  });

  test("deprecated root constants are the production lists", () => {
    expect([...SHENRON_ALLOWED_HOSTS]).toEqual(siteAllowedHosts(production));
    expect([...SHENRON_TRUSTED_ORIGINS]).toEqual(botTrustedOrigins(production));
    expect(SHENRON_ALLOWED_HOSTS).not.toContain("*.vercel.app");
    expect(Object.isFrozen(SHENRON_ALLOWED_HOSTS)).toBe(true);
    expect(Object.isFrozen(SHENRON_TRUSTED_ORIGINS)).toBe(true);
    expect(rootBotTrustedOrigins).toBe(botTrustedOrigins);
  });
});
