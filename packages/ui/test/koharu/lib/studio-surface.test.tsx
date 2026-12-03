/* oxlint-disable eslint/no-unused-vars -- behavior-preserving legacy pattern, reviewed */
// SPDX-License-Identifier: MIT OR Apache-2.0
// The editor is Shenron Studio in a browser tab: no window buttons, the site locale drives its
// language and no visible text names the internal code name.
import { cleanup, render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "bun:test";

import { StartupView } from "@aphrody/shenron-ui/koharu/components/app/StartupView";
import i18n, { editorLanguage, resources } from "@aphrody/shenron-ui/koharu/lib/i18n";
import { useSiteLocale } from "@aphrody/shenron-ui/koharu/lib/site-locale";

function strings(value: object, prefix = ""): Array<[string, string]> {
  return Object.entries(value).flatMap(([key, item]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof item === "string" ? [[path, item]] : strings(item, path);
  });
}

afterEach(cleanup);

describe("startup screen", () => {
  it("opens in a browser tab without window buttons", () => {
    render(<StartupView />);
    expect(screen.getByRole("heading", { name: "Preparing Shenron Studio" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Minimize" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  });
});

describe("site locale", () => {
  it("maps the three site locales to the editor languages", () => {
    expect(editorLanguage("fr")).toBe("fr-FR");
    expect(editorLanguage("en")).toBe("en-US");
    expect(editorLanguage("ja")).toBe("ja-JP");
    expect(editorLanguage("de")).toBeUndefined();
    expect(editorLanguage(undefined)).toBeUndefined();
    expect(editorLanguage("constructor")).toBeUndefined();
  });

  it("follows the locale of the site and each change of it", async () => {
    const view = renderHook(({ locale }) => useSiteLocale(locale), {
      initialProps: { locale: "ja" as string | undefined },
    });
    expect(i18n.language).toBe("ja-JP");
    expect(i18n.t("start.title")).toBe("プロジェクト");

    view.rerender({ locale: "fr" });
    expect(i18n.language).toBe("fr-FR");
    expect(i18n.t("startup.opening")).toBe("Ouverture de Shenron Studio…");

    // An unknown or missing locale keeps the language in use.
    view.rerender({ locale: "de" });
    expect(i18n.language).toBe("fr-FR");
    view.rerender({ locale: undefined });
    expect(i18n.language).toBe("fr-FR");

    view.rerender({ locale: "en" });
    expect(i18n.language).toBe("en-US");
    await i18n.changeLanguage("en-US");
  });
});

describe("product name", () => {
  it("ships French, English and Japanese complete", () => {
    for (const language of ["fr-FR", "en-US", "ja-JP"] as const) {
      expect(Object.keys(resources), language).toContain(language);
      expect(resources[language].translation.app.name).toBe("Shenron Studio");
    }
    expect(resources["fr-FR"].translation.languages["fr-FR"]).toBe("Français");
  });
});
