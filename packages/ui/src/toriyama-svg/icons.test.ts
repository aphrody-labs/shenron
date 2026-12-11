// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import {
  TORIYAMA_ICON_SET,
  getToriyamaIcon,
  listToriyamaIcons,
  renderToriyamaIconSvg,
} from "./icons";

describe("@aphrody/shenron-ui/toriyama-svg/icons", () => {
  test("exposes >= 66 unique canonical manga icons across all 6 categories", () => {
    expect(TORIYAMA_ICON_SET.length).toBeGreaterThanOrEqual(66);
    const ids = new Set(TORIYAMA_ICON_SET.map((i) => i.id));
    expect(ids.size).toBe(TORIYAMA_ICON_SET.length);

    for (const category of [
      "relics",
      "tech",
      "emblems",
      "techniques",
      "places",
      "dragons",
    ] as const) {
      expect(listToriyamaIcons(category).length).toBeGreaterThanOrEqual(2);
    }

    for (const icon of TORIYAMA_ICON_SET) {
      expect(icon.volume).toBeGreaterThanOrEqual(1);
      expect(icon.volume).toBeLessThanOrEqual(42);
      expect(icon.chapter).toBeGreaterThanOrEqual(1);
      expect(icon.paths.length).toBeGreaterThan(0);
    }
  });

  test("renders outline, duotone, and ink 24x24 SVGs and sanitizes color inputs", () => {
    expect(getToriyamaIcon("dragon-radar")?.volume).toBe(1);
    expect(getToriyamaIcon("nonexistent")).toBeUndefined();

    const outline = renderToriyamaIconSvg("dragon-radar", { size: 48, strokeWidth: 2 });
    expect(outline).toContain('viewBox="0 0 24 24"');
    expect(outline).toContain('width="48" height="48"');
    expect(outline).toContain('stroke-linecap="round"');

    const duotone = renderToriyamaIconSvg("kamehameha", {
      size: 64,
      variant: "duotone",
      color: "#FFFFFF",
      accentColor: "#FF850D",
    });
    expect(duotone).toContain('fill="#FF850D"');
    expect(duotone).toContain('stroke="#FFFFFF"');

    const ink = renderToriyamaIconSvg("shenron-head", { size: 64, variant: "ink" });
    expect(ink).toContain('fill="#FAF6F0"');
    expect(ink).toContain('stroke="#131B08"');

    for (const id of ["kame-house", "saiyan-armor", "kaioken", "hyperbolic-time-chamber"]) {
      const rendered = renderToriyamaIconSvg(id, { size: 64, variant: "duotone" });
      expect(rendered).toContain('viewBox="0 0 24 24"');
    }

    const sanitized = renderToriyamaIconSvg("senzu-bean", {
      color: '" onclick="alert(1)',
      accentColor: "javascript:evil",
    });
    expect(sanitized).not.toContain("onclick");
    expect(sanitized).not.toContain("javascript:");
  });
});
