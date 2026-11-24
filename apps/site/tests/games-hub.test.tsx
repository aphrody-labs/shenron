// SPDX-License-Identifier: Apache-2.0
import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { GamesHub } from "../src/components/games/GamesHub";
import fr from "../messages/games-hub/fr.json";
import en from "../messages/games-hub/en.json";
import ja from "../messages/games-hub/ja.json";

function renderHub() {
  return renderToStaticMarkup(<GamesHub />);
}

function articleFor(html: string, href: string) {
  const article = html
    .match(/<article\b[^>]*>[\s\S]*?<\/article>/g)
    ?.find((entry) => entry.includes(`href="${href}"`));
  expect(article).toBeDefined();
  return article!;
}

test("only real wired WASM/WebGPU engines are exposed, never unwired slop mini-games", () => {
  const html = renderHub();
  for (const retired of [
    "/games/2048",
    "/games/tic-tac-toe",
    "/games/rock-paper-scissors",
    "/games/bingo",
    "/games/canon",
  ]) {
    expect(html).not.toContain(`href="${retired}"`);
  }

  for (const [href, action] of [
    ["/games/dragon-pixel/arena", fr.play],
    ["/games/dragon-pixel", fr.pixel.action],
    ["/games/xenoverse-2", fr.xenoverse.action],
    ["/games/budokai-tenkaichi-3", fr.bt3.action],
  ] as const) {
    const article = articleFor(html, href);
    expect(article).toContain(action);
    expect(article.match(/<a\b/g)).toHaveLength(1);
  }
  expect(articleFor(html, "/games/xenoverse-2")).toContain("selon sa disponibilité");
});

test("section shortcuts resolve to unique labelled sections", () => {
  const html = renderHub();
  const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), (match) => match[1]);
  expect(new Set(ids).size).toBe(ids.length);
  const anchors = Array.from(html.matchAll(/href="#([^"]+)"/g), (match) => match[1]);
  expect(new Set(anchors)).toEqual(new Set(["official-catalogue", "explorers"]));
  for (const anchor of anchors) expect(ids).toContain(anchor);
  for (const match of html.matchAll(/aria-labelledby="([^"]+)"/g)) expect(ids).toContain(match[1]);
  expect(html.match(/<h1\b/g)).toHaveLength(1);
});

function leaves(value: unknown, prefix = ""): Record<string, string> {
  if (typeof value === "string") return { [prefix]: value };
  expect(typeof value).toBe("object");
  expect(value).not.toBeNull();
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
      Object.entries(leaves(child, prefix ? `${prefix}.${key}` : key)),
    ),
  );
}

test("French, English and Japanese cover every message including nested game descriptions", () => {
  const reference = Object.keys(leaves(fr)).toSorted();
  for (const dictionary of [fr, en, ja]) {
    const entries = leaves(dictionary);
    expect(Object.keys(entries).toSorted()).toEqual(reference);
    for (const value of Object.values(entries)) expect(value.trim().length).toBeGreaterThan(0);
  }
});
