// SPDX-License-Identifier: Apache-2.0
/**
 * Games hub & native WASM/WebGPU engines shell contract.
 * Unwired slop mini-games (2048, tic-tac-toe, rock-paper-scissors, bingo, canon) are removed.
 */
import { describe, expect, mock, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_LAUNCH_CONFIG } from "@aphrody/shenron-config/wiki-launch-config";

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
mock.module("@/lib/db-universe", () => ({
  dbUniverse: {
    games: async () => ({
      games: [
        {
          id: 1,
          slug: "sparking-zero",
          title: "Dragon Ball: Sparking! ZERO",
          title_ja: null,
          platforms: "PC,PS5,Xbox Series X",
          release_date: 1728604800,
          publisher: "Bandai Namco Entertainment",
          developer: "Spike Chunsoft",
          description: "Combat 3D Budokai Tenkaichi.",
          cover: "/assets/ext/db_games/17.jpg",
        },
      ],
    }),
  },
}));
mock.module("@/lib/ratings", () => ({
  getRatingSummaries: async () => new Map([["1", { average: 4.9, count: 42 }]]),
}));

const { default: JeuxPage } = await import("../src/app/games/page");
const jeuxHtml = renderToStaticMarkup(await JeuxPage());

describe("index /games", () => {
  const html = jeuxHtml;
  const css = readFileSync(join(SRC, "components/games/games-hub.module.css"), "utf8");

  test("une colonne au téléphone, grille ensuite", () => {
    expect(css).toMatch(
      /@media \(max-width: 640px\)[\s\S]*?\.grid,\s*\.explorerGrid,[\s\S]*?grid-template-columns: minmax\(0, 1fr\);/,
    );
    expect(css).toMatch(/\.grid,\s*\.explorerGrid \{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
    expect(css).toMatch(
      /@media \(min-width: 1280px\) \{\s*\.grid \{\s*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/,
    );
    expectNoOwnChrome(html.replace(/<nav\b[^>]*aria-label="[^"]*"[^>]*>[\s\S]*?<\/nav>/, ""));
  });

  test("expose uniquement les moteurs WASM/WebGPU câblés et le catalogue réel", () => {
    expect(html).not.toContain("JOUER");
    expect(html).toContain("Dragon Ball: Sparking! ZERO");
    const liens = html.match(/<a[^>]*href="\/games\/[a-z0-9/-]+"[^>]*>/g) ?? [];
    const destinations = new Set(liens.map((lien) => lien.match(/href="([^"]+)"/)![1]));
    expect([...destinations].toSorted()).toEqual(
      [
        "/games/budokai-tenkaichi-3",
        "/games/dragon-pixel",
        "/games/dragon-pixel/arena",
        "/games/xenoverse-2",
      ].toSorted(),
    );
    expect(css).toMatch(/\.cardLink,\s*\.textLink,[^{]*\{[^}]*min-height: 44px;/);
  });

  test("aucune information réservée au survol", () => {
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
