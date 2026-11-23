import { describe, expect, test } from "bun:test";
import { THEME_COLOR_VARS } from "@aphrody/shenron-config/site-theme";

// The package lives at packages/ui of the shenron checkout; its stylesheets are read next to this test.
const pkgCss = await Bun.file(new URL("../src/styles.css", import.meta.url)).text();
const siteStylesCss = await Bun.file(new URL("../src/site.css", import.meta.url)).text();
const episodeThemesCss = await Bun.file(
  new URL("../src/episode-themes.css", import.meta.url),
).text();
const combined = [pkgCss, siteStylesCss, episodeThemesCss]
  .join("\n")
  .replace(/\/\*[\s\S]*?\*\//g, "");

const themeVars = Object.values(THEME_COLOR_VARS);

/** Returns the body of every top-level `@layer components { … }` block. */
function componentLayers(css: string): string[] {
  const bodies: string[] = [];
  const re = /@layer components\s*\{/g;
  for (let m = re.exec(css); m; m = re.exec(css)) {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    while (i < css.length && depth > 0) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}") depth--;
      i++;
    }
    bodies.push(css.slice(start, i - 1));
  }
  return bodies;
}

describe("styles.css", () => {
  test("the shared palette covers all editable color roles", () => {
    expect(themeVars.length).toBeGreaterThanOrEqual(12);
    expect(new Set(themeVars).size).toBe(themeVars.length);
  });

  test("every editable color has a CSS consumer with a fallback in the UI theme layers", () => {
    expect(siteStylesCss).toContain('@import "./episode-themes.css";');
    expect(
      themeVars.filter((variable) => !new RegExp(`var\\(\\s*${variable}\\s*,`).test(combined)),
    ).toEqual([]);
  });

  test("site.css imports the generated episode themes, video player and shell controls first", () => {
    const imports = siteStylesCss.split(/\r?\n/).filter((l) => l.startsWith("@import"));
    expect(imports.slice(0, 3)).toEqual([
      '@import "./episode-themes.css";',
      '@import "./video-player.css";',
      '@import "./shell-controls.css";',
    ]);
  });

  test("the public site shell uses the DBS editorial palette and preserves the app sidebar", () => {
    expect(siteStylesCss).toContain('[data-shell-variant="site"]');
    expect(siteStylesCss).toContain("var(--dbz-bg, #000000)");
    expect(siteStylesCss).toContain("var(--dbz-yellow, #ffde00)");
    expect(siteStylesCss).toContain("var(--dbz-os, #e8e6db)");
    expect(siteStylesCss).toContain('[data-shell-navigation="horizontal"]');
    expect(siteStylesCss).toContain("@media (prefers-reduced-motion: reduce)");
  });

  test("shared classes sit in @layer components", () => {
    const layered = componentLayers(pkgCss).join("\n");
    for (const cls of [".cible-44", ".card", ".btn", ".btn-primary", ".input", ".badge"]) {
      const escaped = cls.replaceAll(".", String.raw`\.`);
      const re = new RegExp(String.raw`${escaped}(?![\w-])[^{;]*\{`);
      expect({ cls, layered: re.test(layered) }).toEqual({ cls, layered: true });
    }
    // Nothing outside the layers declares these classes.
    let outside = pkgCss;
    for (const body of componentLayers(pkgCss)) outside = outside.replace(body, "");
    expect(
      /\.(card|btn|input|badge|cible-44)(?![\w-])[^{;]*\{/.test(
        outside.replace(/\/\*[\s\S]*?\*\//g, ""),
      ),
    ).toBe(false);
  });

  test("interactive primitives keep a 44px touch target, reduced motion and readable placeholders", async () => {
    for (const file of ["button", "checkbox", "radio-group", "toggle", "switch"]) {
      const src = await Bun.file(new URL(`../src/components/${file}.tsx`, import.meta.url)).text();
      expect({ file, cible: src.includes("cible-44") }).toEqual({ file, cible: true });
    }
    for (const file of ["input", "textarea"]) {
      const src = await Bun.file(new URL(`../src/components/${file}.tsx`, import.meta.url)).text();
      expect(src).not.toContain("placeholder:text-gray-500");
    }
    expect(pkgCss).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*\.cible-44:active/);
  });
});
