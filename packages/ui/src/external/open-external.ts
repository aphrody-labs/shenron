// SPDX-License-Identifier: Apache-2.0
/**
 * Ouverture externe — la seule porte vers l'extérieur du site.
 *
 * L'URL s'ouvre dans un nouvel onglet sans `opener` ni `referrer`.
 * Seuls `http:`, `https:` et `mailto:` passent : jamais `javascript:`, `data:` ni `file:`.
 *
 * Module pur (aucun React) : utilisable depuis un gestionnaire d'événement ou un hook. Le
 * composant `<ExternalLink>` est dans `./ExternalLink`.
 */

/** Schémas que l'on accepte de confier au navigateur. */
export const EXTERNAL_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:", "mailto:"]);

/** Où l'URL a été confiée : nouvel onglet (ou client de messagerie), ou nulle part. */
export type OpenExternalResult = "browser" | "refused";

/** URL absolue au schéma autorisé, sinon `null` (relative, `javascript:`, malformée…). */
export function safeExternalUrl(href: string | URL): URL | null {
  try {
    const url = new URL(String(href).trim());
    return EXTERNAL_PROTOCOLS.has(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

/**
 * Vrai pour une URL absolue sûre qui sort de l'origine courante (ou de `origin`). Une adresse
 * `mailto:` est toujours externe ; un chemin relatif ne l'est jamais.
 */
export function isExternalHref(href: string, origin?: string): boolean {
  const url = safeExternalUrl(href);
  if (!url) return false;
  if (url.protocol === "mailto:") return true;
  const here = origin ?? globalThis.location?.origin;
  return !here || url.origin !== here;
}

/** Ouvre `href` hors du site. Ne rejette jamais. */
export async function openExternal(href: string | URL): Promise<OpenExternalResult> {
  const url = safeExternalUrl(href);
  if (!url) return "refused";
  if (url.protocol === "mailto:") {
    // Un `mailto:` ne navigue pas : il réveille le client de messagerie sans onglet vide.
    if (!globalThis.location) return "refused";
    globalThis.location.assign(url.href);
    return "browser";
  }
  if (typeof globalThis.open !== "function") return "refused";
  // `noopener` : `open` renvoie toujours null, l'onglet ouvert n'a aucune prise sur celui-ci.
  globalThis.open(url.href, "_blank", "noopener,noreferrer");
  return "browser";
}
