// SPDX-License-Identifier: Apache-2.0
"use client";
/**
 * `<ExternalLink>` — les liens sortants.
 *
 * Le lien garde un vrai `href` (clic milieu, copie du lien, aperçu de l'URL) et un
 * `target="_blank"` sûr. Un schéma refusé (`javascript:`…) ne rend pas de lien du tout.
 */
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { safeExternalUrl } from "./open-external";

export type ExternalLinkProps = Omit<ComponentPropsWithoutRef<"a">, "href" | "target"> & {
  href: string;
  children: ReactNode;
  /** Texte réservé aux lecteurs d'écran, par exemple « (nouvel onglet) ». */
  newTabHint?: ReactNode;
};

const BASE_REL = ["noopener", "noreferrer"];

function mergeRel(rel: string | undefined): string {
  const parts = new Set([...BASE_REL, ...(rel ?? "").split(/\s+/).filter(Boolean)]);
  return [...parts].join(" ");
}

export function ExternalLink({ href, children, rel, newTabHint, ...props }: ExternalLinkProps) {
  if (!safeExternalUrl(href)) {
    return <span className={props.className}>{children}</span>;
  }
  return (
    <a {...props} href={href} target="_blank" rel={mergeRel(rel)}>
      {children}
      {newTabHint ? <span className="sr-only">{newTabHint}</span> : null}
    </a>
  );
}
