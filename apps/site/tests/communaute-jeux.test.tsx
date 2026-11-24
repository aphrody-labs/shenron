/**
 * Mini-jeux (lot S4) — contrat du shell, commandes tactiles et repli clavier.
 *
 * Rendu statique (`renderToStaticMarkup`) : il dit ce que le serveur envoie au
 * premier affichage, téléphone comme desktop (les deux ne diffèrent que par les
 * classes de point de rupture, vérifiées ici). Les commandes elles-mêmes sont
 * des fonctions pures, testées sans DOM.
 */
import { describe, expect, mock, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import DragonBall2048 from "../src/app/games/2048/DragonBall2048";
import Page2048 from "../src/app/games/2048/page";
import {
  SWIPE_THRESHOLD,
  directionFromKey,
  directionFromSwipe,
} from "../src/app/games/2048/controls";
import { nextGridIndex } from "../src/components/games/grid-nav";
import { DEFAULT_LAUNCH_CONFIG } from "@aphrody/shenron-config/wiki-launch-config";

const SRC = join(import.meta.dir, "..", "src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

/** Aucun chrome propre à la page : le shell racine fournit nav, en-tête global et pied. */
function expectNoOwnChrome(html: string) {
  expect(html).not.toContain("<main");
  expect(html).not.toContain("<nav");
  expect(html).not.toContain("<footer");
}

describe("2048 — commandes pures", () => {
  test("flèches du clavier → directions, autres touches ignorées", () => {
    expect(directionFromKey("ArrowUp")).toBe("UP");
    expect(directionFromKey("ArrowDown")).toBe("DOWN");
    expect(directionFromKey("ArrowLeft")).toBe("LEFT");
    expect(directionFromKey("ArrowRight")).toBe("RIGHT");
    expect(directionFromKey("Enter")).toBeNull();
    expect(directionFromKey("w")).toBeNull();
  });

  test("balayage : direction dominante au-delà du seuil, rien en dessous", () => {
    expect(directionFromSwipe(SWIPE_THRESHOLD + 1, 4)).toBe("RIGHT");
    expect(directionFromSwipe(-80, 20)).toBe("LEFT");
    expect(directionFromSwipe(10, 60)).toBe("DOWN");
    expect(directionFromSwipe(-5, -45)).toBe("UP");
    // Un simple toucher (ou un tremblement du doigt) ne joue aucun coup.
    expect(directionFromSwipe(12, -8)).toBeNull();
    expect(directionFromSwipe(SWIPE_THRESHOLD, 0)).toBeNull();
  });
});

describe("2048 — rendu", () => {
  const html = renderToStaticMarkup(createElement(DragonBall2048));

  test("plateau focalisable, décrit et annoncé", () => {
    expect(html).toMatch(/tabindex="0"[^>]*role="group"|role="group"[^>]*tabindex="0"/);
    expect(html).toContain('aria-label="Plateau du 2048');
    expect(html).toContain("aria-describedby=");
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Ki total : 0");
    // Le balayage ne bloque le défilement que sur le plateau.
    expect(html.match(/touch-action:none/g)?.length).toBe(1);
  });

  test("quatre boutons directionnels de 48 px au moins", () => {
    for (const label of ["Vers le haut", "Vers le bas", "Vers la gauche", "Vers la droite"]) {
      const bouton = html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`))?.[0];
      expect(bouton).toBeDefined();
      expect(bouton).toContain("min-h-12");
      expect(bouton).toContain("min-w-12");
    }
  });

  test("le composant ne rend plus de titre de page", () => {
    expect(html).not.toContain("<h1");
  });

  test("la page : un seul h1, colonne PageShell, aucun chrome propre", () => {
    const page = renderToStaticMarkup(Page2048());
    expect(page.match(/<h1/g)?.length).toBe(1);
    expect(page).toContain("max-w-[46rem]");
    expectNoOwnChrome(page);
  });
});

// The page reads the launch configuration and games catalogue server-side; the static render mocks server-only modules.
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
  // The hub is styled by its CSS module since the accessible catalogue rebuild
  // (6b753f9f): breakpoints and touch targets live in the stylesheet.
  const css = readFileSync(join(SRC, "components/games/games-hub.module.css"), "utf8");

  test("une colonne au téléphone, grille ensuite", () => {
    expect(css).toMatch(
      /@media \(max-width: 640px\)[\s\S]*?\.grid,\s*\.explorerGrid,[\s\S]*?grid-template-columns: minmax\(0, 1fr\);/,
    );
    expect(css).toMatch(/\.grid,\s*\.explorerGrid \{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
    expect(css).toMatch(
      /@media \(min-width: 1280px\) \{\s*\.grid \{\s*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/,
    );
    // The only <nav> is the in-page section shortcut list, not site chrome.
    expectNoOwnChrome(html.replace(/<nav\b[^>]*aria-label="[^"]*"[^>]*>[\s\S]*?<\/nav>/, ""));
  });

  test("liens de jeu en casse normale et cibles de 44 px", () => {
    expect(html).not.toContain("JOUER");
    const liens = html.match(/<a[^>]*href="\/games\/[a-z0-9-]+"[^>]*>/g) ?? [];
    // Four browser games plus four explorers (Canon, Dragon Pixel, Xenoverse 2, Budokai
    // Tenkaichi 3). The featured banners link again to Canon, Dragon Pixel and Tenkaichi, so
    // the contract counts distinct destinations, not anchors.
    const destinations = new Set(liens.map((lien) => lien.match(/href="([^"]+)"/)![1]));
    expect([...destinations].toSorted()).toEqual(
      [
        "/games/2048",
        "/games/bingo",
        "/games/budokai-tenkaichi-3",
        "/games/canon",
        "/games/dragon-pixel",
        "/games/rock-paper-scissors",
        "/games/tic-tac-toe",
        "/games/xenoverse-2",
      ].toSorted(),
    );
    expect(html).toContain('href="/games/dragon-pixel"');
    expect(html).toContain('href="/games/budokai-tenkaichi-3"');
    expect(css).toMatch(/\.cardLink,\s*\.textLink,[^{]*\{[^}]*min-height: 44px;/);
  });

  test("aucune information réservée au survol", () => {
    expect(html).not.toMatch(/group-hover:opacity-100/);
  });
});

describe("morpion — navigation aux flèches", () => {
  test("déplacement case à case sans bouclage", () => {
    expect(nextGridIndex(4, "ArrowRight")).toBe(5);
    expect(nextGridIndex(5, "ArrowRight")).toBe(5);
    expect(nextGridIndex(4, "ArrowLeft")).toBe(3);
    expect(nextGridIndex(3, "ArrowLeft")).toBe(3);
    expect(nextGridIndex(4, "ArrowDown")).toBe(7);
    expect(nextGridIndex(7, "ArrowDown")).toBe(7);
    expect(nextGridIndex(4, "ArrowUp")).toBe(1);
    expect(nextGridIndex(1, "ArrowUp")).toBe(1);
  });

  test("Début et Fin vont aux bords de la ligne, le reste n'est pas capté", () => {
    expect(nextGridIndex(4, "Home")).toBe(3);
    expect(nextGridIndex(4, "End")).toBe(5);
    expect(nextGridIndex(4, "Enter")).toBeNull();
    expect(nextGridIndex(4, "Tab")).toBeNull();
  });

  test("les cases restent focalisables une fois jouées (aria-disabled, pas disabled)", () => {
    const code = readFileSync(join(SRC, "app/games/tic-tac-toe/MorpionGame.tsx"), "utf8");
    expect(code).toContain("aria-disabled={inert}");
    expect(code).toContain("tabIndex={focusable ? 0 : -1}");
    expect(code).not.toMatch(/disabled=\{disabled \|\| !empty\}/);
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
