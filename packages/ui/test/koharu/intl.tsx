// SPDX-License-Identifier: MIT OR Apache-2.0
// The editor speaks the `koharu` namespace of the site catalogues under the host's IntlProvider:
// the tests provide exactly that, with the real messages of each site locale. A missing message
// or a malformed one fails the test instead of rendering a fallback.
import type { ReactNode } from "react";
import { IntlProvider, type IntlError } from "use-intl";

export type Catalogue = { readonly [key: string]: string | Catalogue };
export type SiteLocale = "fr" | "en" | "ja";

/** The site catalogues are the only source of the editor's messages (read, not imported: the package stays portable). */
async function namespace(locale: SiteLocale): Promise<Catalogue> {
  const url = new URL(`../../../../apps/site/messages/${locale}.json`, import.meta.url);
  return ((await Bun.file(url).json()) as { koharu: Catalogue }).koharu;
}

/** The `koharu` namespace of each site locale, French (the reference) first. */
export const koharuCatalogue: Record<SiteLocale, Catalogue> = {
  fr: await namespace("fr"),
  en: await namespace("en"),
  ja: await namespace("ja"),
};

/** The message at `key` (dotted path) in the `koharu` namespace of `locale`. */
export function message(locale: SiteLocale, key: string): string {
  const value = key
    .split(".")
    .reduce<string | Catalogue | undefined>(
      (node, part) => (typeof node === "object" ? node[part] : undefined),
      koharuCatalogue[locale],
    );
  if (typeof value !== "string") throw new Error(`${locale}: no message at koharu.${key}`);
  return value;
}

// One stable messages object per locale: a fresh one each render would renew every translator.
const providerMessages = {
  fr: { koharu: koharuCatalogue.fr },
  en: { koharu: koharuCatalogue.en },
  ja: { koharu: koharuCatalogue.ja },
};

function fail(error: IntlError): never {
  throw error;
}

export function KoharuIntl({
  locale = "en",
  children,
}: {
  locale?: SiteLocale;
  children: ReactNode;
}) {
  return (
    <IntlProvider
      locale={locale}
      messages={providerMessages[locale]}
      timeZone="Europe/Paris"
      onError={fail}
    >
      {children}
    </IntlProvider>
  );
}
