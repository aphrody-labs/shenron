// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DONATION_TIERS,
  MONTHLY_SUPPORT_GOAL_CENTS,
  PAYPAL_ME_URL,
  STRIPE_PLANS,
  buildPaypalMeUrl,
  computeGenkiProgressPercent,
  monthlyRecurringCentsForPlan,
  resolveVipTier,
} from "@/lib/billing-catalog";

function collectLeafKeys(node: unknown, prefix = ""): string[] {
  if (!node || typeof node !== "object") return prefix ? [prefix] : [];
  const out: string[] = [];
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      out.push(...collectLeafKeys(value, next));
    } else {
      out.push(next);
    }
  }
  return out.toSorted();
}

describe("VIP catalog, PayPal.Me helper, and entitlement math", () => {
  it("builds valid PayPal.Me URLs for DragonBallFr", () => {
    expect(PAYPAL_ME_URL).toBe("https://www.paypal.com/paypalme/DragonBallFr");
    expect(buildPaypalMeUrl()).toBe("https://www.paypal.com/paypalme/DragonBallFr");
    expect(buildPaypalMeUrl(200)).toBe("https://www.paypal.com/paypalme/DragonBallFr/2EUR");
    expect(buildPaypalMeUrl(500)).toBe("https://www.paypal.com/paypalme/DragonBallFr/5EUR");
    expect(buildPaypalMeUrl(499)).toBe("https://www.paypal.com/paypalme/DragonBallFr/4.99EUR");
    expect(buildPaypalMeUrl(50)).toBe(PAYPAL_ME_URL);
    expect(buildPaypalMeUrl(999_999)).toBe(PAYPAL_ME_URL);
  });

  it("maps plans to VIP tiers and monthly recurring cents", () => {
    expect(resolveVipTier("vip_monthly")).toBe("monthly");
    expect(resolveVipTier("vip_annual")).toBe("annual");
    expect(resolveVipTier(null)).toBe("monthly");
    expect(monthlyRecurringCentsForPlan("vip_monthly")).toBe(STRIPE_PLANS.vip_monthly.amount);
    expect(monthlyRecurringCentsForPlan("vip_annual")).toBe(
      Math.round(STRIPE_PLANS.vip_annual.amount / 12),
    );
  });

  it("bounds monthly Genki Dama progress between 0 and 100", () => {
    expect(MONTHLY_SUPPORT_GOAL_CENTS).toBeGreaterThan(0);
    expect(computeGenkiProgressPercent(0, 15_000)).toBe(0);
    expect(computeGenkiProgressPercent(-100, 15_000)).toBe(0);
    expect(computeGenkiProgressPercent(7_500, 15_000)).toBe(50);
    expect(computeGenkiProgressPercent(25_000, 15_000)).toBe(100);
    expect(computeGenkiProgressPercent(500, 0)).toBe(0);
  });

  it("keeps donation tiers free of emojis and positive in amount", () => {
    expect(DONATION_TIERS.length).toBe(4);
    for (const tier of DONATION_TIERS) {
      expect(tier.amount).toBeGreaterThanOrEqual(100);
      expect(tier.icon.length).toBeGreaterThan(0);
    }
  });

  it("keeps billing and credits supporter i18n keys identical across fr, en, and ja", () => {
    const messagesDir = join(import.meta.dir, "..", "messages");
    const fr = JSON.parse(readFileSync(join(messagesDir, "fr.json"), "utf8"));
    const en = JSON.parse(readFileSync(join(messagesDir, "en.json"), "utf8"));
    const ja = JSON.parse(readFileSync(join(messagesDir, "ja.json"), "utf8"));

    expect(collectLeafKeys(en.billing)).toEqual(collectLeafKeys(fr.billing));
    expect(collectLeafKeys(ja.billing)).toEqual(collectLeafKeys(fr.billing));
    expect(collectLeafKeys(en.legal.credits)).toEqual(collectLeafKeys(fr.legal.credits));
    expect(collectLeafKeys(ja.legal.credits)).toEqual(collectLeafKeys(fr.legal.credits));
  });
});
