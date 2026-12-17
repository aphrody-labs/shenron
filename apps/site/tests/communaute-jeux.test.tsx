// SPDX-License-Identifier: Apache-2.0
/**
 * Games hub & native WebGPU/WGSL runtime shell contract.
 * Verifies `/games` renders the fullscreen WebGPU canvas inside `@aphrody/shenron-ui` PageShell
 * without legacy DOM mini-games, duplicate chrome, or external popups.
 */
import { describe, expect, mock, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { DEFAULT_LAUNCH_CONFIG } from "@aphrody/shenron-config/wiki-launch-config";
import { getDictionary } from "../src/lib/i18n";

const SRC = join(import.meta.dir, "..", "src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

function expectNoOwnChrome(html: string) {
  expect(html).not.toContain("<main");
  expect(html).not.toContain("<nav");
  expect(html).not.toContain("<footer");
}

mock.module("server-only", () => ({}));
mock.module("@/lib/wiki-launch-config", () => ({
  getLaunchConfig: async () => structuredClone(DEFAULT_LAUNCH_CONFIG),
}));
mock.module("@/lib/db", () => ({
  db: {
    execute: async () => [
      {
        slug: "son-goku",
        name: "Son Goku",
        race: "Saiyan",
        ki: "9000",
        image: "/assets/wiki/characters/goku.webp",
      },
    ],
  },
}));
mock.module("@/lib/db-universe", () => ({
  assetUrl: (url: string) => url,
  dbUniverse: {
    locations: async () => [
      { slug: "planete-namek", name: "Planète Namek", image: "/assets/wiki/locations/namek.webp" },
    ],
    sagas: async () => ({
      sagas: [{ slug: "saga-namek", name: "Saga Namek", image: "/assets/wiki/sagas/namek.webp" }],
    }),
  },
}));

const { default: JeuxPage } = await import("../src/app/games/page");
const jeuxHtml = renderToStaticMarkup(
  <NextIntlClientProvider locale="fr" messages={getDictionary("fr")} timeZone="Europe/Paris">
    {await JeuxPage()}
  </NextIntlClientProvider>,
);

describe("index /games", () => {
  const html = jeuxHtml;

  test("monte Tenkaichi Arena avec les personnages et arènes DB sans chrome dupliqué", () => {
    expectNoOwnChrome(html);
    expect(html).toContain("Tenkaichi Arena");
    expect(html).toContain("Son Goku");
    expect(html).toContain("Planète Namek");
    expect(html).toContain("Tournoi Tenkaichi");
    expect(html).toContain("Arène WebGPU 3D");
    expect(html).not.toMatch(/group-hover:opacity-100/);
  });
});

describe("contrat du shell — jeux", () => {
  const sources = files(join(SRC, "app/games"))
    .concat(files(join(SRC, "components/games")))
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => [f, readFileSync(f, "utf8")] as const);

  test("PageShell et PageHeader viennent de @aphrody/shenron-ui", () => {
    for (const [f, code] of sources) {
      expect(`${f}: ${code.includes("@/components/PageHeader")}`).toBe(`${f}: false`);
      expect(`${f}: ${code.includes("GamePageLayout")}`).toBe(`${f}: false`);
      expect(`${f}: ${/import \{[^}]*PageShell[^}]*\} from "@\/components\/kit"/.test(code)}`).toBe(
        `${f}: false`,
      );
    }
  });

  test("aucun conteneur maison, aucune ouverture externe directe", () => {
    for (const [f, code] of sources) {
      expect(`${f}: ${/container mx-auto/.test(code)}`).toBe(`${f}: false`);
      expect(`${f}: ${code.includes("window.open")}`).toBe(`${f}: false`);
      expect(`${f}: ${code.includes('target="_blank"')}`).toBe(`${f}: false`);
    }
  });
});
