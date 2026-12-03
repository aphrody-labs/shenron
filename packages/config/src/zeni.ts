// SPDX-License-Identifier: Apache-2.0
/**
 * Symbole et format de la monnaie du serveur, les Zénis.
 *
 * Un seul endroit pour le symbole : il était écrit à la main sous trois formes
 * (« ¥ », « zénis », « zéni ») selon l'écran. « Ƶ » (U+01B5) est lu comme une
 * lettre par les polices : pas un emoji, et il ne se confond pas avec le yen.
 * L'espace insécable empêche le symbole de partir seul à la ligne.
 */
export const ZENI_SYMBOL = "Ƶ";

/**
 * `1250` → `1 250 Ƶ` in French, `1,250 Ƶ` in English (non-breaking space). The caller passes
 * the reader's locale: this package has no request and must not guess one.
 */
export function formatZeni(n: number | null | undefined, locale: string): string {
  const v = typeof n === "number" && Number.isFinite(n) ? n : 0;
  return `${v.toLocaleString(locale)}\u00a0${ZENI_SYMBOL}`;
}

/** Signed amount for a gain or a loss: `+100 Ƶ`, `−50 Ƶ`. */
export function formatZeniDelta(n: number, locale: string): string {
  const signe = n > 0 ? "+" : n < 0 ? "−" : "";
  return `${signe}${formatZeni(Math.abs(n), locale)}`;
}
