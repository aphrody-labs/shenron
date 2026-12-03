// SPDX-License-Identifier: MIT OR Apache-2.0
// The editor speaks the `koharu` namespace of the site catalogues under the host's IntlProvider:
// the tests provide exactly that, with the real messages of each site locale (`../helpers/site-intl`).
import type { ReactNode } from "react";
import { type Catalogue, SiteIntl, type SiteLocale, siteCatalogue } from "../helpers/site-intl";

export type { Catalogue, SiteLocale };

/** The `koharu` namespace of each site locale, French (the reference) first. */
export const koharuCatalogue: Record<SiteLocale, Catalogue> = {
  fr: siteCatalogue.fr.koharu as Catalogue,
  en: siteCatalogue.en.koharu as Catalogue,
  ja: siteCatalogue.ja.koharu as Catalogue,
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

export function KoharuIntl({
  locale = "en",
  children,
}: {
  locale?: SiteLocale;
  children: ReactNode;
}) {
  return (
    <SiteIntl locale={locale} messages={providerMessages[locale]}>
      {children}
    </SiteIntl>
  );
}
