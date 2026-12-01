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

describe("TvTopAppBar (YouTube × Crunchyroll × Impeccable TV navigation)", () => {
  test("renders real labeled navigation with Lucide icons, search trigger, and native mobile bottom bar", () => {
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
    expect(navLinks.map((a) => a.textContent?.trim())).toEqual([
      "Épisodes",
      "Films & OAV",
      "Chronologie",
    ]);
    for (const link of navLinks) {
      expect(link.querySelector("svg")).not.toBeNull();
    }

    const active = nav!.querySelector('a[aria-current="page"]');
    expect(active?.textContent?.trim()).toBe("Épisodes");

    const mobileNav = container.querySelector('nav[aria-label="Navigation mobile Shenron TV"]');
    expect(mobileNav).not.toBeNull();
    expect(mobileNav!.querySelectorAll("a, button").length).toBe(4);
  });

  test("marks Films & OAV and Chronologie active on both /tv/* and tv.dragonballfr.com root paths", () => {
    for (const [pathname, expected] of [
      ["/tv/movies", "Films & OAV"],
      ["/movies", "Films & OAV"],
      ["/tv/timeline", "Chronologie"],
      ["/timeline", "Chronologie"],
    ] as const) {
      const html = renderToStaticMarkup(
        <LocaleProvider>
          <TvTopAppBar pathname={pathname} />
        </LocaleProvider>,
      );
      const el = document.createElement("div");
      el.innerHTML = html;
      const active = el.querySelector(
        'nav[aria-label="Navigation Shenron TV"] a[aria-current="page"]',
      );
      expect(active?.textContent?.trim()).toBe(expected);
    }
  });
});
