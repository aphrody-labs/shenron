// SPDX-License-Identifier: Apache-2.0
import "./dom-preload";
import { describe, expect, mock, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { LocaleProvider } from "../src/lib/i18n/client";

mock.module("../src/lib/use-me", () => ({
  useMe: () => ({ authenticated: false, username: null, avatar: null, isAdmin: false }),
}));
mock.module("../src/lib/auth-client", () => ({ authClient: {} }));

const { TvTopAppBar } = await import("../src/components/tv/TvTopAppBar");

describe("TvTopAppBar (icon-only modern TV top bar)", () => {
  test("renders icon-only navigation links and controls with accessible labels and zero visible nav text", () => {
    const html = renderToStaticMarkup(
      <LocaleProvider>
        <TvTopAppBar pathname="/tv" onOpenSearch={() => {}} />
      </LocaleProvider>,
    );

    const container = document.createElement("div");
    container.innerHTML = html;

    const header = container.querySelector("header[data-tv-topbar]");
    expect(header).not.toBeNull();

    const nav = header!.querySelector('nav[aria-label="Navigation Shenron TV"]');
    expect(nav).not.toBeNull();

    const navLinks = [...nav!.querySelectorAll("a[href]")];
    expect(navLinks.length).toBe(6);

    // Every nav item must be icon-only (zero visible text content) and carry an accessible aria-label.
    for (const link of navLinks) {
      expect(link.textContent?.trim()).toBe("");
      expect(link.getAttribute("aria-label")?.trim().length).toBeGreaterThan(2);
      expect(link.querySelector("svg")).not.toBeNull();
    }

    // Active TV Episodes link is marked aria-current="page".
    const active = nav!.querySelector('a[aria-current="page"]');
    expect(active?.getAttribute("aria-label")).toBe("TV & Épisodes");

    // Theme fieldset uses 3 icon-only buttons with zero visible text.
    const themeBtns = [...header!.querySelectorAll("fieldset button[aria-pressed]")];
    expect(themeBtns.length).toBe(3);
    for (const btn of themeBtns) {
      expect(btn.textContent?.trim()).toBe("");
      expect(btn.getAttribute("aria-label")?.trim().length).toBeGreaterThan(2);
      expect(btn.querySelector("svg")).not.toBeNull();
    }
  });

  test("marks Films & OAV active on /tv/movies and Chronologie active on /tv/timeline", () => {
    const moviesHtml = renderToStaticMarkup(
      <LocaleProvider>
        <TvTopAppBar pathname="/tv/movies" />
      </LocaleProvider>,
    );
    const moviesEl = document.createElement("div");
    moviesEl.innerHTML = moviesHtml;
    expect(moviesEl.querySelector('a[aria-current="page"]')?.getAttribute("aria-label")).toBe(
      "Films & OAV",
    );

    const timelineHtml = renderToStaticMarkup(
      <LocaleProvider>
        <TvTopAppBar pathname="/tv/timeline" />
      </LocaleProvider>,
    );
    const timelineEl = document.createElement("div");
    timelineEl.innerHTML = timelineHtml;
    expect(timelineEl.querySelector('a[aria-current="page"]')?.getAttribute("aria-label")).toBe(
      "Chronologie",
    );
  });
});
