// SPDX-License-Identifier: Apache-2.0
// openExternal et ExternalLink : nouvel onglet sûr, schémas dangereux refusés.
import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ExternalLink, isExternalHref, openExternal, safeExternalUrl } from "../../src/external";

const realOpen = globalThis.open;
let opened: Array<[string | URL | undefined, string | undefined, string | undefined]> = [];

beforeEach(() => {
  opened = [];
  globalThis.open = mock((url?: string | URL, target?: string, features?: string) => {
    opened.push([url, target, features]);
    return null;
  }) as unknown as typeof globalThis.open;
});

afterEach(() => {
  cleanup();
  globalThis.open = realOpen;
});

describe("safeExternalUrl / isExternalHref", () => {
  test("only http(s) and mailto pass", () => {
    expect(safeExternalUrl("https://dragonballfr.com/wiki")?.href).toBe(
      "https://dragonballfr.com/wiki",
    );
    expect(safeExternalUrl("mailto:contact@dragonballfr.com")).not.toBeNull();
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "file:///etc/passwd", "/wiki"])
      expect(safeExternalUrl(bad)).toBeNull();
  });

  test("same origin and relative paths are not external", () => {
    expect(isExternalHref("https://gemini.google.com/a", "https://dragonballfr.com")).toBe(true);
    expect(isExternalHref("https://dragonballfr.com/a", "https://dragonballfr.com")).toBe(false);
    expect(isExternalHref("/wiki/goku", "https://dragonballfr.com")).toBe(false);
    expect(isExternalHref("mailto:a@b.c", "https://dragonballfr.com")).toBe(true);
  });
});

describe("openExternal", () => {
  test("browser: new tab without opener nor referrer", async () => {
    expect(await openExternal("https://www.shueisha.co.jp/")).toBe("browser");
    expect(opened).toEqual([["https://www.shueisha.co.jp/", "_blank", "noopener,noreferrer"]]);
  });

  test("refuses dangerous schemes everywhere", async () => {
    expect(await openExternal("javascript:alert(1)")).toBe("refused");
    expect(await openExternal("file:///etc/passwd")).toBe("refused");
    expect(opened).toEqual([]);
  });
});

describe("<ExternalLink>", () => {
  test("browser: a real link, new tab, safe rel, screen-reader hint", () => {
    render(
      <ExternalLink href="https://gemini.google.com/" rel="me" newTabHint="(nouvel onglet)">
        Source
      </ExternalLink>,
    );
    const link = screen.getByRole("link", { name: "Source (nouvel onglet)" });
    expect(link.getAttribute("href")).toBe("https://gemini.google.com/");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer me");
    // Le clic reste celui du navigateur : rien n'est intercepté.
    expect(fireEvent.click(link)).toBe(true);
    expect(opened).toEqual([]);
  });

  test("an unsafe scheme renders no link", () => {
    render(<ExternalLink href="javascript:alert(1)">Piège</ExternalLink>);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("Piège")).toBeTruthy();
  });
});
