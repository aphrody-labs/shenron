// SPDX-License-Identifier: MIT OR Apache-2.0
// Components of this package speak the site catalogues (`apps/site/messages/{fr,en,ja}.json`)
// through the host's IntlProvider (`use-intl`, next-intl's on the site). The tests provide exactly
// that, with the real messages of each site locale. A missing or malformed message fails the test
// instead of rendering a fallback.
import type { ReactNode } from "react";
import { IntlProvider, type IntlError } from "use-intl";

export type Catalogue = { readonly [key: string]: string | Catalogue };
export type SiteLocale = "fr" | "en" | "ja";

/** Read, not imported: the package stays portable and carries no catalogue of its own. */
async function load(locale: SiteLocale): Promise<Catalogue> {
  const url = new URL(`../../../../apps/site/messages/${locale}.json`, import.meta.url);
  return (await Bun.file(url).json()) as Catalogue;
}

/** The full site catalogue of each locale, French (the reference) first. */
export const siteCatalogue: Record<SiteLocale, Catalogue> = {
  fr: await load("fr"),
  en: await load("en"),
  ja: await load("ja"),
};

/** The message at the dotted `key` of `locale`'s catalogue. */
export function siteMessage(locale: SiteLocale, key: string): string {
  const value = key
    .split(".")
    .reduce<string | Catalogue | undefined>(
      (node, part) => (typeof node === "object" ? node[part] : undefined),
      siteCatalogue[locale],
    );
  if (typeof value !== "string") throw new Error(`${locale}: no message at ${key}`);
  return value;
}

function fail(error: IntlError): never {
  throw error;
}

/** The host IntlProvider, with the real catalogue of `locale` (French by default, as the site). */
export function SiteIntl({
  locale = "fr",
  messages = siteCatalogue[locale],
  children,
}: {
  locale?: SiteLocale;
  messages?: Catalogue;
  children: ReactNode;
}) {
  return (
    <IntlProvider locale={locale} messages={messages} timeZone="Europe/Paris" onError={fail}>
      {children}
    </IntlProvider>
  );
}

/** `render(ui, { wrapper: siteIntlWrapper("en") })`. */
export function siteIntlWrapper(locale: SiteLocale = "fr") {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <SiteIntl locale={locale}>{children}</SiteIntl>;
  };
}
