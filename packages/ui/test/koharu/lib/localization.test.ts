import { describe, expect, it } from "bun:test";
import { createTranslator, type IntlError, type Messages } from "use-intl";

import { orderedLanguageChoices } from "@aphrody/shenron-ui/koharu/lib/translation";

import { type SiteLocale, koharuCatalogue, message } from "../intl";

const locales = Object.keys(koharuCatalogue) as SiteLocale[];

function strings(value: object, prefix = ""): Array<[string, string]> {
  return Object.entries(value).flatMap(([key, item]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof item === "string" ? [[path, item]] : strings(item, path);
  });
}

/** The ICU arguments of a message (`{name}`, `{count, plural, ...}`), sorted. */
function argumentsOf(text: string): string[] {
  return [
    ...new Set(Array.from(text.matchAll(/\{\s*(\w+)\s*[,}]/g), ([, name]) => name!)),
  ].toSorted();
}

function translator(locale: SiteLocale) {
  return createTranslator({
    locale,
    // Keys come from the catalogue walk below: the translator takes any key of the namespace.
    messages: { koharu: koharuCatalogue[locale] } as Messages,
    namespace: "koharu",
    onError: (error: IntlError) => {
      throw error;
    },
  });
}

describe("editor localization", () => {
  it("speaks the koharu namespace of the three site catalogues, French first", () => {
    expect(locales).toEqual(["fr", "en", "ja"]);
    for (const locale of locales) expect(koharuCatalogue[locale], locale).toBeObject();
  });

  it("defines in every locale exactly the keys of French, the reference", () => {
    const reference = strings(koharuCatalogue.fr).map(([key]) => key);
    for (const locale of locales) {
      const own = strings(koharuCatalogue[locale]).map(([key]) => key);
      expect(
        reference.filter((key) => !own.includes(key)),
        `${locale}: missing keys`,
      ).toEqual([]);
      expect(
        own.filter((key) => !reference.includes(key)),
        `${locale}: extra keys`,
      ).toEqual([]);
    }
  });

  it("formats every message of every locale as ICU, with the arguments of French", () => {
    const reference = new Map(strings(koharuCatalogue.fr));
    for (const locale of locales) {
      const t = translator(locale);
      for (const [key, source] of strings(koharuCatalogue[locale])) {
        expect(source, `${locale}: ${key}`).not.toMatch(/\{\{\s*\w+\s*\}\}|\$t\(/);
        expect(key, `${locale}: ${key}`).not.toMatch(/_(?:zero|one|two|few|many|other)$/);
        const names = argumentsOf(source);
        expect(names, `${locale}: ${key}`).toEqual(argumentsOf(reference.get(key) ?? ""));
        const values = Object.fromEntries(names.map((name) => [name, 2]));
        const text = t(key, values);
        expect(text.trim(), `${locale}: ${key}`).not.toBe("");
        expect(text, `${locale}: ${key}`).not.toMatch(/[{}]/);
        expect(text, `${locale}: ${key}`).not.toMatch(/[ÃƒÃ‚]|Ã¢(?:â‚¬|â„¢|Å“)|Ã¯Â¿Â½|ï¿½/);
      }
    }
  });

  it("chooses the plural form of each locale and prints the raw count", () => {
    const expected: Record<SiteLocale, [string, string, string]> = {
      fr: ["0 calque", "1 calque", "1200 calques"],
      en: ["0 layers", "1 layer", "1200 layers"],
      ja: ["0レイヤー", "1レイヤー", "1200レイヤー"],
    };
    for (const locale of locales) {
      const t = translator(locale);
      expect(
        [0, 1, 1200].map((count) => t("navigator.layerCount", { count })),
        locale,
      ).toEqual(expected[locale]);
    }
    expect(translator("fr")("activity.downloadingFiles", { count: 3 })).toBe(
      "Téléchargement de 3 fichiers",
    );
    expect(translator("en")("fontPicker.activeFilterCount", { count: 1 })).toBe("1 active filter");
  });

  it("shows the product name, never the code name, in any visible string", () => {
    for (const locale of locales) {
      for (const [key, value] of strings(koharuCatalogue[locale])) {
        expect(value, `${locale}: ${key}`).not.toMatch(/koharu/i);
      }
    }
  });

  it("keeps the code name out of the visible text of the sources", async () => {
    const root = Bun.fileURLToPath(new URL("../../../src/koharu/", import.meta.url));
    const hits: string[] = [];
    for (const file of new Bun.Glob("**/*.{ts,tsx}").scanSync(root)) {
      const text = (await Bun.file(`${root}${file}`).text())
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "")
        .replace(/^(?:import|export)\b[^;]*?\bfrom\s*"[^"]*";?/gm, "")
        // The catalogue namespace is a key, not visible text.
        .replaceAll('useTranslations("koharu")', "");
      // A string literal that is not a code identifier (module path, key, model id, attribute).
      for (const [literal] of text.matchAll(/"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g)) {
        if (/koharu/i.test(literal) && (/\s/.test(literal) || /Koharu/.test(literal))) {
          hits.push(`${file}: ${literal}`);
        }
      }
      // JSX text.
      for (const [jsx] of text.matchAll(/>[^<>{}=;]*koharu[^<>{}=;]*</gi))
        hits.push(`${file}: ${jsx}`);
    }
    expect(hits).toEqual([]);
  });

  it("distinguishes a font origin from source text", () => {
    for (const locale of locales) {
      expect(message(locale, "fontPicker.source"), locale).not.toBe(
        message(locale, "inspector.source"),
      );
    }
  });

  it("orders language choices by their displayed name without mutating the source", () => {
    const languages = [
      { tag: "ja-JP", name: "Japanese" },
      { tag: "zh-CN", name: "Simplified Chinese" },
      { tag: "en-US", name: "English" },
      { tag: "de-DE", name: "German" },
    ];

    expect(orderedLanguageChoices(languages).map((language) => language.name)).toEqual([
      "English",
      "German",
      "Japanese",
      "Simplified Chinese",
    ]);
    expect(languages.map((language) => language.name)).toEqual([
      "Japanese",
      "Simplified Chinese",
      "English",
      "German",
    ]);
  });
});
